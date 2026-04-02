using System.Text;
using Api.Services.AI.Abstractions;
using Api.Services.AI.Models;
using Whisper.net;
using Whisper.net.Ggml;

namespace Api.Services.AI.Implementations
{
    public class WhisperSttProvider : ISttProvider, IDisposable
    {
        private readonly SttOptions _options;
        private readonly ILogger<WhisperSttProvider> _logger;
        private readonly SemaphoreSlim _lock = new(1, 1);

        private WhisperFactory? _factory;
        private WhisperProcessor? _processor;
        private bool _initialized;
        private bool _disposed;

        public bool IsReady => _initialized && _processor != null;

        public WhisperSttProvider(SttOptions options, ILogger<WhisperSttProvider> logger)
        {
            _options = options;
            _logger = logger;
        }

        public async Task<string> TranscribeAsync(Stream audioStream, CancellationToken ct = default)
        {
            await EnsureInitializedAsync(ct);

            if (_processor == null)
                throw new InvalidOperationException("Whisper model failed to load.");

            await _lock.WaitAsync(ct);
            try
            {
                var sb = new StringBuilder();
                await foreach (var segment in _processor.ProcessAsync(audioStream, ct))
                {
                    sb.Append(segment.Text);
                }
                var result = sb.ToString().Trim();
                _logger.LogInformation("Transcribed {Length} chars: {Text}",
                    result.Length, result[..Math.Min(result.Length, 100)]);
                return result;
            }
            finally
            {
                _lock.Release();
            }
        }

        private async Task EnsureInitializedAsync(CancellationToken ct)
        {
            if (_initialized) return;

            await _lock.WaitAsync(ct);
            try
            {
                if (_initialized) return;

                var modelPath = await EnsureModelExistsAsync(ct);
                _logger.LogInformation("Loading Whisper model from {Path}...", modelPath);

                _factory = WhisperFactory.FromPath(modelPath);
                _processor = _factory.CreateBuilder()
                    .WithLanguage(_options.Language)
                    .Build();

                _initialized = true;
                _logger.LogInformation("Whisper model loaded (language={Language}).", _options.Language);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to initialize Whisper model.");
                throw;
            }
            finally
            {
                _lock.Release();
            }
        }

        private async Task<string> EnsureModelExistsAsync(CancellationToken ct)
        {
            var dir = Path.GetFullPath(_options.ModelDirectory);
            Directory.CreateDirectory(dir);

            var modelFile = Path.Combine(dir, $"{_options.ModelName}.bin");
            if (File.Exists(modelFile))
                return modelFile;

            // Parse model type from name (e.g. "ggml-base" → GgmlType.Base)
            var ggmlType = _options.ModelName switch
            {
                "ggml-tiny" => GgmlType.Tiny,
                "ggml-base" => GgmlType.Base,
                "ggml-small" => GgmlType.Small,
                "ggml-medium" => GgmlType.Medium,
                "ggml-large-v3" => GgmlType.LargeV3,
                _ => GgmlType.Base
            };

            _logger.LogInformation("Downloading Whisper model {Model} (this may take a few minutes)...",
                _options.ModelName);

            using var httpClient = new HttpClient();
            var downloader = new WhisperGgmlDownloader(httpClient);
            using var modelStream = await downloader.GetGgmlModelAsync(ggmlType, cancellationToken: ct);
            using var fileStream = File.Create(modelFile);
            await modelStream.CopyToAsync(fileStream, ct);

            _logger.LogInformation("Model downloaded to {Path} ({Size:N0} bytes).",
                modelFile, new FileInfo(modelFile).Length);

            return modelFile;
        }

        public void Dispose()
        {
            if (_disposed) return;
            _disposed = true;
            _processor?.Dispose();
            _factory?.Dispose();
            _lock.Dispose();
        }
    }
}
