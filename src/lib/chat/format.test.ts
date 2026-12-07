import { describe, expect, it } from "vitest";
import { formatDuration, slaTone } from "./format";

describe("formatDuration", () => {
  it("formata minutos, horas e dias", () => {
    expect(formatDuration(20_000)).toBe("agora");
    expect(formatDuration(12 * 60_000)).toBe("12m");
    expect(formatDuration((3 * 60 + 5) * 60_000)).toBe("3h 05m");
    expect(formatDuration((52 * 60) * 60_000)).toBe("2d 4h");
  });
  it("não retorna valores negativos", () => {
    expect(formatDuration(-5000)).toBe("agora");
  });
});

describe("slaTone", () => {
  it("classifica pela idade do chamado", () => {
    expect(slaTone(10 * 60_000)).toBe("ok");
    expect(slaTone(45 * 60_000)).toBe("warn");
    expect(slaTone(3 * 60 * 60_000)).toBe("late");
  });
});
