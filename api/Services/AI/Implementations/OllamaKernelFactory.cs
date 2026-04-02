using Api.Services.AI.Abstractions;
using Api.Services.AI.Models;
using Microsoft.SemanticKernel;

#pragma warning disable SKEXP0070 // Ollama connector is experimental

namespace Api.Services.AI.Implementations
{
    /// <summary>
    /// Creates a Semantic Kernel backed by a local Ollama instance.
    /// Default configuration targets http://localhost:11434 with llama3.2.
    /// </summary>
    public class OllamaKernelFactory : IAiKernelFactory
    {
        private readonly AiOptions _options;
        private readonly ILogger<OllamaKernelFactory> _logger;

        public OllamaKernelFactory(AiOptions options, ILogger<OllamaKernelFactory> logger)
        {
            _options = options;
            _logger = logger;
        }

        public Kernel CreateKernel()
        {
            _logger.LogInformation(
                "Creating Ollama kernel: model={Model}, endpoint={Endpoint}",
                _options.OllamaModel, _options.OllamaBaseUrl);

            var builder = Kernel.CreateBuilder();

            builder.AddOllamaChatCompletion(
                modelId: _options.OllamaModel,
                endpoint: new Uri(_options.OllamaBaseUrl));

            return builder.Build();
        }
    }
}
