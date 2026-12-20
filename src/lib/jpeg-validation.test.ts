import { describe, expect, it } from "vitest";
import { isJpegPayload } from "./jpeg-validation";

const VALID_1PX_JPEG = "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD6pooooA//2Q==";

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

describe("camera JPEG validation", () => {
  it("accepts a structurally valid JPEG", () => {
    expect(isJpegPayload(decodeBase64(VALID_1PX_JPEG))).toBe(true);
  });

  it("rejects bytes that only imitate the JPEG signature", () => {
    expect(isJpegPayload(Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]))).toBe(false);
    expect(isJpegPayload(Uint8Array.from([0xff, 0xd8, 0xff, 0x00, 0x00]))).toBe(false);
  });

  it("rejects truncated images and trailing data after the end marker", () => {
    const valid = decodeBase64(VALID_1PX_JPEG);
    expect(isJpegPayload(valid.slice(0, -2))).toBe(false);
    const trailing = new Uint8Array(valid.length + 1);
    trailing.set(valid);
    trailing[trailing.length - 1] = 0;
    expect(isJpegPayload(trailing)).toBe(false);
  });
});