import { describe, expect, test } from "bun:test";
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { RadialDurationPicker } from "../../src/shared/ui/RadialDurationPicker";

function ControlledPicker({ initial = 60 }: { initial?: number }) {
  const [minutes, setMinutes] = useState(initial);
  return <RadialDurationPicker value={minutes} onChange={setMinutes} />;
}

describe("RadialDurationPicker", () => {
  test("exibe o tempo central com tabular-nums e formatação compacta", () => {
    render(<ControlledPicker initial={90} />);

    const display = screen.getByTestId("radial-duration-display");
    expect(display).toHaveTextContent("1h 30m");
    expect(display).toHaveClass("tabular-nums");
  });

  test("botões de atalho rápido (+30m, +1h, +2h, +3h) somam tempo respeitando limite de 1440m", () => {
    render(<ControlledPicker initial={60} />);
    const display = screen.getByTestId("radial-duration-display");

    fireEvent.click(screen.getByRole("button", { name: "+30m" }));
    expect(display).toHaveTextContent("1h 30m");

    fireEvent.click(screen.getByRole("button", { name: "+1h" }));
    expect(display).toHaveTextContent("2h 30m");

    fireEvent.click(screen.getByRole("button", { name: "+2h" }));
    expect(display).toHaveTextContent("4h 30m");

    fireEvent.click(screen.getByRole("button", { name: "+3h" }));
    expect(display).toHaveTextContent("7h 30m");

    for (let i = 0; i < 10; i += 1) {
      fireEvent.click(screen.getByRole("button", { name: "+3h" }));
    }
    expect(display).toHaveTextContent("24h");
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "1440");
  });

  test("arraste com PointerEvents acumula múltiplas voltas com snap de 15 em 15 minutos", () => {
    render(<ControlledPicker initial={60} />);
    const svg = screen.getByTestId("radial-duration-svg");
    const display = screen.getByTestId("radial-duration-display");

    // Centro fallback (120, 120): 12h=(120,20), 3h=(220,120), 6h=(120,220), 9h=(20,120)
    fireEvent.pointerDown(svg, { pointerId: 1, clientX: 120, clientY: 20 });
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 220, clientY: 120 }); // +15m -> 75m
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 120, clientY: 220 }); // +15m -> 90m
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 20, clientY: 120 });  // +15m -> 105m
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 120, clientY: 20 });  // +15m -> 120m (1 volta completa)
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 220, clientY: 120 }); // +15m -> 135m
    fireEvent.pointerUp(svg, { pointerId: 1, clientX: 220, clientY: 120 });

    expect(display).toHaveTextContent("2h 15m");
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "135");
  });

  test("não permite descer abaixo de 15 minutos", () => {
    render(<ControlledPicker initial={30} />);
    const svg = screen.getByTestId("radial-duration-svg");
    const display = screen.getByTestId("radial-duration-display");

    fireEvent.keyDown(svg, { key: "ArrowDown" });
    expect(display).toHaveTextContent("15m");

    fireEvent.keyDown(svg, { key: "ArrowDown" });
    expect(display).toHaveTextContent("15m");
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "15");
  });
});
