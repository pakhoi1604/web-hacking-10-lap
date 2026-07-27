# Executor B — JSON DTO consumer (SECURE / defense build). No YAML parser.
FROM ruby:3.3-slim@sha256:005ed5a2d39180f571c1a6041513803651b68269ee1e735ae7f2f29d983f87b0

# Build deps for native gems (puma), removed after bundle install.
RUN apt-get update && apt-get install -y --no-install-recommends build-essential \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY Gemfile Gemfile.lock ./
RUN bundle install --jobs 4 --retry 3 \
 && apt-get purge -y build-essential && apt-get autoremove -y
COPY app.rb ./

# Run as non-root; marker volume mounted at /lab-data by compose.
RUN useradd -m app && mkdir -p /lab-data && chown app:app /lab-data
USER app

EXPOSE 9090
CMD ["bundle", "exec", "ruby", "app.rb"]
