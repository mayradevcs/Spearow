import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { installImageFallback } from "../../src/shared/lib/imageFallback";

const IGDB = "https://images.igdb.com/igdb/image/upload";

describe("imagem que não carrega", () => {
  afterEach(cleanup);
  installImageFallback();

  test("tenta o tamanho normal, a cópia do servidor e por fim o quadro liso", () => {
    render(<img alt="capa" src={`${IGDB}/t_cover_big/abc.jpg`} srcSet={`${IGDB}/t_cover_big_2x/abc.jpg 2x`} />);
    const image = screen.getByAltText("capa") as HTMLImageElement;

    fireEvent.error(image);
    expect(image.hasAttribute("srcset")).toBe(false);

    fireEvent.error(image);
    expect(image.getAttribute("src")).toBe("/api/media/igdb/cover_big/abc.webp");
    expect(image.dataset.broken).toBeUndefined();

    fireEvent.error(image);
    expect(image.getAttribute("src")).toStartWith("data:image/svg+xml");
    expect(image.dataset.broken).toBe("true");
  });

  test("arte do SteamGridDB que falha é marcada como quebrada", () => {
    render(<img alt="arte" src="https://cdn2.steamgriddb.com/hero/abc.png" />);
    const image = screen.getByAltText("arte") as HTMLImageElement;

    fireEvent.error(image);

    expect(image.dataset.broken).toBe("true");
  });
});
