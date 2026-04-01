using Api.Services.AI.Abstractions;
using Api.Services.AI.Models;
using Microsoft.SemanticKernel;

namespace Api.Services.AI.Implementations
{
    /// <summary>
    /// Creates a Semantic Kernel backed by Azure OpenAI.
    /// To switch from Ollama: set AiOptions.Provider to "AzureOpenAi" and fill in
    /// AzureDeploymentName, AzureEndpoint, and AzureApiKey. No code changes needed.
    /// </summary>
    public class AzureOpenAiKernelFactory : IAiKernelFactory
    {
        private readonly AiOptions _options;
        private readonly ILogger<AzureOpenAiKernelFactory> _logger;

        public AzureOpenAiKernelFactory(AiOptions options, ILogger<AzureOpenAiKernelFactory> logger)
        {
            _options = options;
            _logger = logger;
        }

        public Kernel CreateKernel()
        {
            if (string.IsNullOrWhiteSpace(_options.AzureEndpoint))
                throw new InvalidOperationException("AiOptions.AzureEndpoint is required for AzureOpenAi provider.");
            if (string.IsNullOrWhiteSpace(_options.AzureApiKey))
                throw new InvalidOperationException("AiOptions.AzureApiKey is required for AzureOpenAi provider.");
            if (string.IsNullOrWhiteSpace(_options.AzureDeploymentName))
                throw new InvalidOperationException("AiOptions.AzureDeploymentName is required for AzureOpenAi provider.");

            _logger.LogInformation(
                "Creating Azure OpenAI kernel: deployment={Deployment}, endpoint={Endpoint}",
                _options.AzureDeploymentName, _options.AzureEndpoint);

            var builder = Kernel.CreateBuilder();

            builder.AddAzureOpenAIChatCompletion(
                deploymentName: _options.AzureDeploymentName,
                endpoint: _options.AzureEndpoint,
                apiKey: _options.AzureApiKey);

            return builder.Build();
        }
    }
}
