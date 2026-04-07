using Api.Services.AI.Abstractions;
using Api.Services.AI.Models;
using Microsoft.SemanticKernel;

namespace Api.Services.AI.Implementations
{
    /// <summary>
    /// Creates a Semantic Kernel backed by the OpenAI API (non-Azure).
    /// Uses AiOptions.OpenAiModel and AiOptions.OpenAiApiKey.
    /// </summary>
    public class OpenAiKernelFactory : IAiKernelFactory
    {
        private readonly AiOptions _options;
        private readonly ILogger<OpenAiKernelFactory> _logger;

        public OpenAiKernelFactory(AiOptions options, ILogger<OpenAiKernelFactory> logger)
        {
            _options = options;
            _logger = logger;
        }

        public Kernel CreateKernel()
        {
            if (string.IsNullOrWhiteSpace(_options.OpenAiModel))
                throw new InvalidOperationException("AiOptions.OpenAiModel is required for OpenAI provider.");
            if (string.IsNullOrWhiteSpace(_options.OpenAiApiKey))
                throw new InvalidOperationException("AiOptions.OpenAiApiKey is required for OpenAI provider.");

            _logger.LogInformation(
                "Creating OpenAI kernel: model={Model}", _options.OpenAiModel);

            var builder = Kernel.CreateBuilder();

            builder.AddOpenAIChatCompletion(
                modelId: _options.OpenAiModel,
                apiKey: _options.OpenAiApiKey);

            return builder.Build();
        }
    }
}

