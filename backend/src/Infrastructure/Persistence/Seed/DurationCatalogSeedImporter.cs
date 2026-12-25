using System.Globalization;
using System.Text;
using Domain.Entities;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Microsoft.VisualBasic.FileIO;

namespace Infrastructure.Persistence.Seed;

public sealed class DurationCatalogSeedImporter(
    AppDbContext db,
    IOptions<CatalogSeedOptions> options,
    ILogger<DurationCatalogSeedImporter> logger)
{
    private const int BatchSize = 2000;

    public async Task<int> ImportAsync(
        string? contentRootPath = null,
        CancellationToken ct = default,
        string? baseDirectory = null)
    {
        if (await db.DurationCatalogEntries.AnyAsync(ct))
        {
            var existingCount = await db.DurationCatalogEntries.CountAsync(ct);
            logger.LogInformation(
                "DurationCatalogEntries já possui {TotalEntries} registros. Importação inicial ignorada.",
                existingCount);
            return 0;
        }

        var fallbackPath = Path.Combine(baseDirectory ?? AppContext.BaseDirectory, "Data", "hltb-seed.csv");
        var csvPath = ResolveCsvPath(options.Value.CsvPath, contentRootPath, fallbackPath);
        if (csvPath is null)
        {
            logger.LogWarning(
                "Arquivo de seed de durações não encontrado (Configurado: '{ConfiguredPath}', Fallback: '{FallbackPath}'). Boot seguirá sem importação.",
                options.Value.CsvPath,
                fallbackPath);
            return 0;
        }

        var configuredPath = options.Value.CsvPath;
        if (!string.IsNullOrWhiteSpace(configuredPath) && csvPath == fallbackPath)
        {
            logger.LogWarning(
                "CatalogSeed:CsvPath '{ConfiguredPath}' não encontrado. Usando o fallback '{FallbackPath}'.",
                configuredPath,
                fallbackPath);
        }

        logger.LogInformation(
            "Arquivo de seed de durações encontrado em '{CsvPath}'. Iniciando importação...",
            csvPath);

        var previousAutoDetect = db.ChangeTracker.AutoDetectChangesEnabled;
        db.ChangeTracker.AutoDetectChangesEnabled = false;

        try
        {
            using var parser = new TextFieldParser(csvPath, Encoding.UTF8)
            {
                TextFieldType = FieldType.Delimited,
                HasFieldsEnclosedInQuotes = true,
                TrimWhiteSpace = false
            };
            parser.SetDelimiters(",");

            if (parser.EndOfData)
            {
                logger.LogWarning("Arquivo de seed de durações '{CsvPath}' está vazio.", csvPath);
                return 0;
            }

            var header = parser.ReadFields();
            if (header is null || header.Length < 7)
            {
                logger.LogWarning("Cabeçalho inválido no arquivo de seed de durações '{CsvPath}'.", csvPath);
                return 0;
            }

            await using var transaction = await db.Database.BeginTransactionAsync(ct);

            var batch = new List<DurationCatalogEntry>(BatchSize);
            var totalImported = 0;

            while (!parser.EndOfData)
            {
                ct.ThrowIfCancellationRequested();

                string[]? fields;
                try
                {
                    fields = parser.ReadFields();
                }
                catch (MalformedLineException ex)
                {
                    logger.LogWarning(ex, "Linha malformada ignorada na linha {LineNumber} do seed.", parser.ErrorLineNumber);
                    continue;
                }

                if (fields is null || fields.Length < 7 || string.IsNullOrWhiteSpace(fields[0]))
                {
                    continue;
                }

                var entry = DurationCatalogEntry.Create(
                    originalTitle: fields[0],
                    normalizedTitle: fields[1],
                    developer: fields[2],
                    releaseYear: ParseNullableInt(fields[3]),
                    mainStoryMinutes: ParseNullableInt(fields[4]),
                    explorerMinutes: ParseNullableInt(fields[5]),
                    completionistMinutes: ParseNullableInt(fields[6]));

                batch.Add(entry);

                if (batch.Count >= BatchSize)
                {
                    db.DurationCatalogEntries.AddRange(batch);
                    await db.SaveChangesAsync(ct);
                    db.ChangeTracker.Clear();
                    totalImported += batch.Count;
                    batch.Clear();
                }
            }

            if (batch.Count > 0)
            {
                db.DurationCatalogEntries.AddRange(batch);
                await db.SaveChangesAsync(ct);
                db.ChangeTracker.Clear();
                totalImported += batch.Count;
                batch.Clear();
            }

            await transaction.CommitAsync(ct);
            var totalEntries = await db.DurationCatalogEntries.CountAsync(ct);
            logger.LogInformation(
                "Importados {TotalImported} registros de duração a partir de '{CsvPath}'. Total em DurationCatalogEntries: {TotalEntries}.",
                totalImported,
                csvPath,
                totalEntries);
            return totalImported;
        }
        finally
        {
            db.ChangeTracker.AutoDetectChangesEnabled = previousAutoDetect;
        }
    }

    private static string? ResolveCsvPath(string? configuredPath, string? contentRootPath, string fallbackPath)
    {
        if (!string.IsNullOrWhiteSpace(configuredPath))
        {
            var trimmed = configuredPath.Trim();
            if (File.Exists(trimmed))
            {
                return trimmed;
            }

            if (!Path.IsPathRooted(trimmed) && !string.IsNullOrWhiteSpace(contentRootPath))
            {
                var contentRootCandidate = Path.Combine(contentRootPath, trimmed);
                if (File.Exists(contentRootCandidate))
                {
                    return contentRootCandidate;
                }
            }
        }

        return File.Exists(fallbackPath) ? fallbackPath : null;
    }

    private static int? ParseNullableInt(string? raw) =>
        int.TryParse(raw?.Trim(), NumberStyles.Integer, CultureInfo.InvariantCulture, out var value)
            ? value
            : null;
}
