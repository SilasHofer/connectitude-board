namespace Api.Services.AI.Abstractions
{
    public interface ISttProvider
    {
        Task<string> TranscribeAsync(Stream audioStream, CancellationToken ct = default);
        bool IsReady { get; }
    }
}
