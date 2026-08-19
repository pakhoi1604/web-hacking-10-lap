# Executor B — the downstream executor (INSECURE build).
#
# Role in the parser differential: B receives the RAW request body that Validator
# A already "checked" and reparses it with Ruby Psych. Psych DECODES a single-bang
# `!binary` local tag, so the witness key `? !binary "cGFyZW50"` becomes the string
# key `parent` here — the exact key A (Go yaml.v3) was blind to. When B sees
# `parent`, it imports the named profile from the mock internal registry and writes
# a marker. The registry + marker are a SAFE sink: no file write outside the lab
# volume, no host access. They only prove the differential bypassed policy A.
require 'sinatra/base'
require 'psych'
require 'json'
require 'securerandom'
require 'fileutils'

class ExecutorB < Sinatra::Base
  set :bind, '0.0.0.0'
  set :port, 9090
  set :logging, true
  # Internal-only service reached by service name (executor-b) over the isolated
  # Docker network. Empty permitted_hosts disables Sinatra 4.x HostAuthorization,
  # which would otherwise 403 the `Host: executor-b` requests from validator-a.
  set :host_authorization, { permitted_hosts: [] }

  REGISTRY_DIR = ENV.fetch('REGISTRY_DIR', '/registry')
  MARKER_DIR   = ENV.fetch('MARKER_DIR', '/lab-data')
  # Registry allowlist: profile names must be simple identifiers AND have a fixture.
  SAFE_NAME = /\A[a-z0-9][a-z0-9-]{0,63}\z/

  JOBS = {}
  MUTEX = Mutex.new

  def self.ground_truth? = ENV['GROUND_TRUTH'] == '1'

  # Load a registry profile fixture by name, or nil if not allowlisted/absent.
  def load_profile(name)
    return nil unless name.is_a?(String) && SAFE_NAME.match?(name)
    path = File.join(REGISTRY_DIR, "#{name}.json")
    # Defence-in-depth: the resolved path must stay inside REGISTRY_DIR.
    return nil unless File.expand_path(path).start_with?(File.expand_path(REGISTRY_DIR) + File::SEPARATOR)
    return nil unless File.file?(path)
    JSON.parse(File.read(path))
  rescue StandardError
    nil
  end

  # Parse raw YAML and decide the profile. Returns [profile, result].
  def apply_document(raw)
    doc = Psych.safe_load(raw, permitted_classes: [], aliases: true)
    return ['default', 'DEFAULT_APPLIED'] unless doc.is_a?(Hash)

    # Psych decodes `!binary` -> the string key "parent" is present here even when
    # A (Go) never saw it. This is the reparse that the raw-forward enabled.
    if doc.key?('parent')
      profile = load_profile(doc['parent'].to_s)
      if profile
        job = SecureRandom.hex(8)
        write_marker(job, profile['profile'])
        return [profile['profile'], 'PARENT_APPLIED']
      end
    end
    ['default', 'DEFAULT_APPLIED']
  end

  def write_marker(job, profile)
    FileUtils.mkdir_p(MARKER_DIR)
    File.write(File.join(MARKER_DIR, "marker-#{job}.txt"),
               "profile=#{profile}\nlab=lab10-parser-differentials\n")
  rescue StandardError
    # Marker is ground-truth only; never fail the request on marker IO.
  end

  post '/apply' do
    raw = request.body.read
    profile, result = apply_document(raw)
    id = SecureRandom.hex(8)
    MUTEX.synchronize { JOBS[id] = { state: 'done', profile: profile, result: result } }
    content_type :json
    status 202
    { job_id: id, result: result }.to_json
  end

  get '/jobs/:id' do
    job = MUTEX.synchronize { JOBS[params['id']] }
    content_type :json
    halt(404, { error: 'unknown job' }.to_json) unless job
    { state: job[:state], profile: job[:profile], result: job[:result] }.to_json
  end

  get '/healthz' do
    'ok'
  end

  # Ground-truth-only: expose B's reconstructed keys for CP1/tests. Never part of
  # the attacker oracle; disabled unless GROUND_TRUTH=1.
  post '/debug/parse' do
    halt(404, { error: 'not found' }.to_json) unless ExecutorB.ground_truth?
    content_type :json
    begin
      doc = Psych.safe_load(request.body.read, permitted_classes: [], aliases: true)
      keys = doc.is_a?(Hash) ? doc.keys.map { |k| k.to_s } : []
      { parser: 'ruby-psych', keys: keys, hasParent: (doc.is_a?(Hash) && doc.key?('parent')) }.to_json
    rescue StandardError => e
      { parser: 'ruby-psych', error: e.message }.to_json
    end
  end

  run! if app_file == $PROGRAM_NAME
end
