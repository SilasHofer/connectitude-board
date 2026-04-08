using Microsoft.SemanticKernel;

namespace Api.Services.AI.Abstractions
{
    /// <summary>
    /// Creates a configured Semantic Kernel instance.
    /// Implementations select the underlying model provider (Ollama, Azure OpenAI, etc.).
    /// Switching providers requires only changing which implementation is registered in DI.
    /// </summary>
    public interface IAiKernelFactory
    {
        Kernel CreateKernel();
    }
}
