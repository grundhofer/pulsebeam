import { expect, test } from "vitest";
import { readSetting, writeSetting } from "./appearance";

test("a setting stands on <html> and in the storage, where theme-init.js reads it", () => {
  writeSetting("theme", "dark");
  expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  expect(localStorage.getItem("sb-theme")).toBe("dark");
  expect(readSetting("theme")).toBe("dark");
  writeSetting("theme", null);
  expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
  expect(localStorage.getItem("sb-theme")).toBeNull();
});
