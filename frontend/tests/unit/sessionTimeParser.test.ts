import { describe, expect, test } from "bun:test";
import { parseSessionMinutes } from "../../src/shared/utils/sessionTimeParser";

describe("parseSessionMinutes", () => {
  test("converte horas com vírgula ou ponto para minutos arredondados", () => {
    expect(parseSessionMinutes("1,5")).toBe(90);
    expect(parseSessionMinutes("2.0")).toBe(120);
    expect(parseSessionMinutes("0,25")).toBe(15);
    expect(parseSessionMinutes("1,333")).toBe(80);
  });

  test("dá prioridade ao campo de horas sobre o campo de minutos", () => {
    expect(parseSessionMinutes("1,5", "45")).toBe(90);
    expect(parseSessionMinutes("0,5", "120")).toBe(30);
  });

  test("usa minutos quando horas está vazio ou inválido", () => {
    expect(parseSessionMinutes("", "45")).toBe(45);
    expect(parseSessionMinutes("abc", "30")).toBe(30);
  });

  test("ignora valores inválidos, negativos ou zero", () => {
    expect(parseSessionMinutes("0")).toBeNull();
    expect(parseSessionMinutes("-1,5")).toBeNull();
    expect(parseSessionMinutes("abc")).toBeNull();
    expect(parseSessionMinutes("", "0")).toBeNull();
    expect(parseSessionMinutes("", "-10")).toBeNull();
    expect(parseSessionMinutes("", "")).toBeNull();
  });
});
