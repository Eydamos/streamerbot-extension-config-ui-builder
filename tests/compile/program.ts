import { generateDefinition } from "../../src/codegen/generate";
import type { Config } from "../../src/model/types";

/**
 * A C# program that builds each config. It writes the schema of the first one, as the library stores it, to the file in
 * its first argument. ConfigUi.Show is left out, because it needs the libraries of Streamer.bot.
 */
export function compileProgram(configs: Config[]): string {
    const calls = configs.map((_, index) =>
        index === 0 ? "ConfigDefinition first = Config1();" : `Config${index + 1}();`,
    );
    const methods = configs.map(
        (config, index) => `
    private static ConfigDefinition Config${index + 1}()
    {
        return ${generateDefinition(config)};
    }
`,
    );
    return `using System;
using System.IO;
using System.Reflection;
using ExtensionConfigUi.Api;

public static class Program
{
    public static void Main(string[] args)
    {
        ${calls.join("\n        ")}
        File.WriteAllText(args[0], Schema(first));
    }
${methods.join("")}
    // The writer of the library is internal.
    private static string Schema(ConfigDefinition definition)
    {
        const BindingFlags any = BindingFlags.Instance | BindingFlags.Static |
            BindingFlags.Public | BindingFlags.NonPublic;
        object description = typeof(ConfigDefinition).GetProperty("Description", any).GetValue(definition);
        Type writer = typeof(ConfigDefinition).Assembly.GetType("ExtensionConfigUi.Json.Schema.SchemaWriter", true);
        return (string)writer.GetMethod("Write", any).Invoke(null, new[] { description });
    }
}
`;
}
