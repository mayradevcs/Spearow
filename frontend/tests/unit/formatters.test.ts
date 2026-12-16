import { describe, expect, test } from "bun:test";
import {
  formatCampaignHours,
  formatDurationCompact,
  formatHoursDecimal,
  formatRelativeDate,
  formatRelativeTimePtBr,
  formatShortChartDate,
} from "../../src/shared/lib/formatters";

describe("formatters (pt-BR)", () => {
  test("formata horas com vírgula decimal", () => {
    expect(formatHoursDecimal(90)).toBe("1,5 h");
    expect(formatHoursDecimal(45)).toBe("0,8 h");
    expect(formatHoursDecimal(120)).toBe("2 h");
    expect(formatHoursDecimal(0)).toBe("0 h");
  });

  test("formata duração em formato compacto", () => {
    expect(formatDurationCompact(90)).toBe("1h 30m");
    expect(formatDurationCompact(45)).toBe("45m");
    expect(formatDurationCompact(120)).toBe("2h");
    expect(formatDurationCompact(0)).toBe("0m");
  });

  test("formata estimativa de campanha apenas em horas inteiras com arredondamento acima de 30 minutos e piso de 1h", () => {
    expect(formatCampaignHours(990)).toBe("16h");
    expect(formatCampaignHours(991)).toBe("17h");
    expect(formatCampaignHours(25)).toBe("1h");
    expect(formatCampaignHours(1)).toBe("1h");
    expect(formatCampaignHours(30)).toBe("1h");
    expect(formatCampaignHours(31)).toBe("1h");
    expect(formatCampaignHours(60)).toBe("1h");
    expect(formatCampaignHours(90)).toBe("1h");
    expect(formatCampaignHours(91)).toBe("2h");
    expect(formatCampaignHours(0)).toBeNull();
    expect(formatCampaignHours(-10)).toBeNull();
    expect(formatCampaignHours(null)).toBeNull();
    expect(formatCampaignHours(undefined)).toBeNull();
    expect(formatCampaignHours(Number.NaN)).toBeNull();
  });

  test("formata datas relativas Hoje, Ontem e DD/MM/AAAA", () => {
    const today = "2026-11-28";
    expect(formatRelativeDate("2026-11-28", today)).toBe("Hoje");
    expect(formatRelativeDate("2026-11-27", today)).toBe("Ontem");
    expect(formatRelativeDate("2026-11-15", today)).toBe("15/11/2026");
  });

  test("formata rótulos curtos de gráfico Hoje, Ontem e DD/MM", () => {
    const today = "2026-11-28";
    expect(formatShortChartDate("2026-11-28", today)).toBe("Hoje");
    expect(formatShortChartDate("2026-11-27", today)).toBe("Ontem");
    expect(formatShortChartDate("2026-11-15", today)).toBe("15/11");
  });

  test("formata tempo relativo em pt-BR via Intl.RelativeTimeFormat", () => {
    const now = new Date("2026-12-10T12:00:00.000Z");
    expect(formatRelativeTimePtBr("2026-12-08T12:00:00.000Z", now)).toBe(
      "há 2 dias"
    );
    expect(formatRelativeTimePtBr("2026-12-10T09:00:00.000Z", now)).toBe(
      "há 3 horas"
    );
    expect(formatRelativeTimePtBr("2026-12-10T11:45:00.000Z", now)).toBe(
      "há 15 minutos"
    );
    expect(formatRelativeTimePtBr("2026-12-10T11:59:50.000Z", now)).toBe(
      "agora"
    );
  });
});
