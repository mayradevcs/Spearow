import { describe, expect, test } from "bun:test";
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { RadialDurationPicker } from "../../src/shared/ui/RadialDurationPicker";

function ControlledPicker({ initial = 60 }: { initial?: number }) {
  const [minutes, setMinutes] = useState(initial);
  return <RadialDurationPicker value={minutes} onChange={setMinutes} />;
}

describe("RadialDurationPicker", () => {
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

    fireEvent.pointerDown(svg, { pointerId: 1, clientX: 120, clientY: 20 });
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 220, clientY: 120 });
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 120, clientY: 220 });
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 20, clientY: 120 });
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 120, clientY: 20 });
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 220, clientY: 120 });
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
