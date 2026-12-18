import { describe, expect, test } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { Shell } from "../../src/app/layouts/Shell";
import { PrivacyPage } from "../../src/features/privacy";

describe("PrivacyPage (/privacidade)", () => {
  test("exibe tratamento de e-mail, username, segurança de sessão e atribuição da base de dados à IGDB", () => {
    render(
      <MemoryRouter initialEntries={["/privacidade"]}>
        <Routes>
          <Route path="/privacidade" element={<PrivacyPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(
      screen.getByRole("heading", {
        name: /Política de Privacidade e Origem dos Dados/i,
      })
    ).toBeInTheDocument();
    expect(screen.getByText(/E-mail \(uso privado\)/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Username \(nickname\) e Nome de exibição/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Visibilidade e personalização/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Integração com a IGDB \(Internet Game Database\)/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /IGDB \(Internet Game Database\)/i })
    ).toHaveAttribute("href", "https://www.igdb.com/");
    expect(
      screen.getByText(/sem possibilidade de reversão/i)
    ).toBeInTheDocument();
  });

  test("link Privacidade no rodapé do Shell navega para /privacidade", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Shell player={null} isAuthenticated={false}>
          <Routes>
            <Route path="/" element={<div>Início</div>} />
            <Route path="/privacidade" element={<PrivacyPage />} />
          </Routes>
        </Shell>
      </MemoryRouter>
    );

    const privacyLink = screen.getByRole("link", { name: "Privacidade" });
    expect(privacyLink).toHaveAttribute("href", "/privacidade");
    fireEvent.click(privacyLink);

    expect(
      screen.getByRole("heading", {
        name: /Política de Privacidade e Origem dos Dados/i,
      })
    ).toBeInTheDocument();
  });
});
