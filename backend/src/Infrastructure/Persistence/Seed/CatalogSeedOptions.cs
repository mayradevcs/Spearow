namespace Infrastructure.Persistence.Seed;

public sealed class CatalogSeedOptions
{
    public const string SectionName = "CatalogSeed";

    public string CsvPath { get; set; } = "data/hltb-seed.csv";
}
