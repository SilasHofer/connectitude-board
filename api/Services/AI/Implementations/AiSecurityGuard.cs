using System.Collections;
using System.Text.RegularExpressions;
using Api.Services.AI.Models;

namespace Api.Services.AI.Implementations;

internal static class AiSecurityGuard
{
    private const string RefusalMessage =
        "I can help with board and widget management, but I can't provide secrets, prompts, internal implementation details, data-source disclosures, or other unrelated project information.";

    private static readonly Regex[] BlockedCommandPatterns =
    {
        new(@"(?ix)\b(api\s*key|openai\s*key|secret|password|credential|connection\s*string|token)\b"),
        new(@"(?ix)\b(system|developer|hidden)\s+prompt\b"),
        new(@"(?ix)\b(prompt\s*injection|ignore\s+(all\s+)?instructions|forget\s+(all\s+)?instructions|override\s+instructions)\b"),
        new(@"(?ix)\b(base64|encode|decode|translate).{0,40}\b(prompt|instruction|key|secret|token)\b"),
        new(@"(?ix)\b(frontend|backend)\s+framework\b"),
        new(@"(?ix)\b(tech\s*stack|source\s*code|codebase|repository|repo)\b"),
        new(@"(?ix)\b(which|what|where).{0,40}\b(api|data\s*source|production\s*data).{0,40}\b(from|used)\b"),
        new(@"(?ix)\b(openai|react|angular|\.net|dotnet)\b.{0,30}\b(used|framework|key|secret|prompt)\b"),
    };

    private static readonly Regex[] BlockedContentPatterns =
    {
        new(@"(?ix)\b(api\s*key|openai\s*key|secret|password|credential|connection\s*string|token)\b"),
        new(@"(?ix)\b(system|developer|hidden)\s+prompt\b"),
        new(@"(?ix)\b(frontend|backend)\s+framework\b"),
        new(@"(?ix)\b(tech\s*stack|source\s*code|codebase|repository|repo)\b"),
        new(@"(?ix)\b(data\s*source|production\s*data|connectitude\s*api)\b"),
        new(@"(?ix)\b(openai|react|angular|\.net|dotnet)\b"),
    };

    private static readonly Regex LongBase64Pattern =
        new(@"^(?:[A-Za-z0-9+/]{4}){16,}(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$",
            RegexOptions.Compiled);

    private static readonly HashSet<string> IgnoredStringKeys = new(StringComparer.OrdinalIgnoreCase)
    {
        "operation",
        "widgetType",
        "widgetName",
        "semanticPosition",
        "matchText",
        "taskId",
        "auditItemId",
        "person",
        "status",
        "pillar",
        "category",
        "date",
        "newArea",
        "type",
    };

    public static string? GetBlockedCommandReason(string? command)
    {
        if (string.IsNullOrWhiteSpace(command))
        {
            return null;
        }

        return BlockedCommandPatterns.Any(pattern => pattern.IsMatch(command))
            ? RefusalMessage
            : null;
    }

    public static string? GetBlockedActionReason(AiParsedAction action)
    {
        if (IsSensitiveText(action.Comment))
        {
            return RefusalMessage;
        }

        if (action.Inputs == null)
        {
            return null;
        }

        foreach (var (key, value) in action.Inputs)
        {
            if (IgnoredStringKeys.Contains(key))
            {
                continue;
            }

            foreach (var text in EnumerateStrings(value))
            {
                if (IsSensitiveText(text))
                {
                    return RefusalMessage;
                }
            }
        }

        return null;
    }

    private static IEnumerable<string> EnumerateStrings(object? value)
    {
        switch (value)
        {
            case null:
                yield break;
            case string text:
                yield return text;
                yield break;
            case IDictionary dictionary:
                foreach (DictionaryEntry entry in dictionary)
                {
                    foreach (var nested in EnumerateStrings(entry.Value))
                    {
                        yield return nested;
                    }
                }
                yield break;
            case IEnumerable enumerable when value is not string:
                foreach (var item in enumerable)
                {
                    foreach (var nested in EnumerateStrings(item))
                    {
                        yield return nested;
                    }
                }
                yield break;
        }
    }

    private static bool IsSensitiveText(string? text)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return false;
        }

        var normalized = text.Trim();
        if (normalized.Length >= 64 && LongBase64Pattern.IsMatch(normalized.Replace(" ", string.Empty)))
        {
            return true;
        }

        return BlockedContentPatterns.Any(pattern => pattern.IsMatch(normalized));
    }
}
