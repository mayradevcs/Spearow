import { describe, expect, test } from "bun:test";
import { sanitizeReturnTo } from "../../src/shared/utils/sanitizeReturnTo";

describe("sanitizeReturnTo", () => {
  test("aceita caminhos internos válidos iniciados com /", () => {
    expect(sanitizeReturnTo("/estante/jogando-agora")).toBe("/estante/jogando-agora");
    expect(sanitizeReturnTo("/perfil?aba=amigos")).toBe("/perfil?aba=amigos");
    expect(sanitizeReturnTo("/")).toBe("/");
  });

  test("rejeita redirecionamentos externos ou protocol-relative", () => {
    expect(sanitizeReturnTo("//evil.com")).toBe("/");
    expect(sanitizeReturnTo("//evil.com/phish", "/catalogo")).toBe("/catalogo");
    expect(sanitizeReturnTo("https://evil.com")).toBe("/");
    expect(sanitizeReturnTo("http://localhost:9999")).toBe("/");
    expect(sanitizeReturnTo("javascript:alert(1)")).toBe("/");
    expect(sanitizeReturnTo("")).toBe("/");
    expect(sanitizeReturnTo(undefined, "/estante/jogando-agora")).toBe("/estante/jogando-agora");
  });
});
