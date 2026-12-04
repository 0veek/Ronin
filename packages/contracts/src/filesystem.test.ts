import * as Schema from "effect/Schema";
import { describe, expect, it } from "vite-plus/test";

import {
  FilesystemBrowseError,
  FilesystemBrowseResult,
  FilesystemGetMetadataInput,
} from "./filesystem.ts";

const encodeBrowseResult = Schema.encodeSync(FilesystemBrowseResult);
const decodeBrowseResult = Schema.decodeUnknownSync(FilesystemBrowseResult);
const encodeBrowseError = Schema.encodeSync(FilesystemBrowseError);
const decodeBrowseError = Schema.decodeUnknownSync(FilesystemBrowseError);

describe("FilesystemGetMetadataInput", () => {
  const decode = Schema.decodeUnknownSync(FilesystemGetMetadataInput);
  it("bounds request size and path lengths", () => {
    expect(() => decode({ paths: [] })).toThrow();
    expect(() => decode({ paths: Array.from({ length: 65 }, () => "/file") })).toThrow();
    expect(() => decode({ paths: ["/" + "x".repeat(512)] })).toThrow();
    expect(decode({ paths: Array.from({ length: 64 }, () => "/file") }).paths).toHaveLength(64);
  });
});

describe("FilesystemBrowseResult", () => {
  it("round-trips the exact parent path when it ends in a space", () => {
    const result = {
      parentPath: "/tmp/t3-browse/repo ",
      entries: [{ name: "child", fullPath: "/tmp/t3-browse/repo /child" }],
    };
    const encoded = encodeBrowseResult(result);

    expect(encoded).toEqual(result);
    expect(decodeBrowseResult(encoded)).toEqual(result);
  });
});

describe("FilesystemBrowseError", () => {
  it("derives a stable message from browse context while retaining the cause", () => {
    const cause = new Error("sensitive filesystem detail");
    const error = new FilesystemBrowseError({
      cwd: "/workspace",
      partialPath: "./src/mai",
      failure: "read_directory_failed",
      parentPath: "/workspace/src",
      cause,
    });

    expect(error.message).toBe("Failed to browse filesystem path './src/mai' from '/workspace'.");
    expect(error.message).not.toContain(cause.message);
    expect(error.cause).toBe(cause);
  });

  it("round-trips the exact parent path when reading the directory fails", () => {
    const parentPath = "/tmp/t3-browse/missing ";
    const error = new FilesystemBrowseError({
      partialPath: `${parentPath}/`,
      failure: "read_directory_failed",
      parentPath,
    });
    const encoded = encodeBrowseError(error);

    expect(encoded.parentPath).toBe(parentPath);
    expect(decodeBrowseError(encoded).parentPath).toBe(parentPath);
  });

  it("decodes legacy message-only errors during rolling upgrades", () => {
    const error = decodeBrowseError({
      _tag: "FilesystemBrowseError",
      message: "Legacy filesystem browse failure.",
    });

    expect(error.message).toBe("Legacy filesystem browse failure.");
    expect(error.partialPath).toBeUndefined();
    expect(error.failure).toBeUndefined();
  });
});
