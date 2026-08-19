# Executor B — the downstream executor (SECURE / defense build).
#
# Root-cause fix: B consumes ONLY the JSON DTO produced by Validator A. There is
# no YAML parser (Psych) in the request path, so B cannot re-derive `parent` from
# the `!binary` witness — the parser differential is gone. B trusts A's single,
# validated representation instead of reparsing raw bytes. Note this is NOT
# "block the !binary tag": no tag-specific logic exists here; the class of bug is
# removed by construction, not patched by blocklist.
require 'sinatra/base'
require 'json'
require 'securerandom'
require 'fileutils'

class ExecutorBSecure < Sinatra::Base
  set :bind, '0.0.0.0'
  set :port, 9090
  set :logging, true
  set :host_authorization, { permitted_hosts: [] }

  REGISTRY_DIR = ENV.fetch('REGISTRY_DIR', '/registry')
  MARKER_DIR   = ENV.fetch('MARKER_DIR', '/lab-data')
  SAFE_NAME = /\A[a-z0-9][a-z0-9-]{0,63}\z/

  JOBS = {}
  MUTEX = Mutex.new

  def load_profile(name)
    return nil unless name.is_a?(String) && SAFE_NAME.match?(name)
    path = File.join(REGISTRY_DIR, "#{name}.json")
    return nil unless File.expand_path(path).start_with?(File.expand_path(REGISTRY_DIR) + File::SEPARATOR)
    return nil unless File.file?(path)
    JSON.parse(File.read(path))
  rescue StandardError
    nil
  end

  # Consume the validated DTO. Because A already made the security decision and
  # `parent` is not an allowlisted DTO field, this branch is effectively
  # unreachable for the differential witness — but it is kept so baseline
  # behaviour (an explicitly-allowed parent, if the policy ever permitted one)
  # stays identical to the insecure executor for benign inputs.
  def apply_dto(dto)
    return ['default', 'DEFAULT_APPLIED'] unless dto.is_a?(Hash)
    if dto.key?('parent')
      profile = load_profile(dto['parent'].to_s)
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
    File.write(File.join(MARKER_DIR, "marker-#{job}.txt"), "profile=#{profile}\n")
  rescue StandardError
    nil
  end

  post '/apply-dto' do
    dto = JSON.parse(request.body.read) rescue nil
    profile, result = apply_dto(dto)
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

  run! if app_file == $PROGRAM_NAME
end
