const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { Point } = require("lumine");

const HIGHLIGHTS_PATH = path.join(__dirname, "../..", "grammars", "xml-highlights.scm");

describe("XML Tree-sitter highlights", () => {
  let editor;
  let languageMode;

  beforeEach(async () => {
    await lumine.packages.activatePackage("language-xml");
  });

  afterEach(() => editor?.destroy());

  async function setUp(text) {
    editor = await lumine.workspace.open("highlights.xml");
    editor.setText(text);
    languageMode = editor.getBuffer().languageMode;
    await languageMode.ready;
    assert.equal(
      editor.getSyntaxNodeAtBufferPosition([0, 0], (node) => !node.parent).hasError,
      false,
    );
  }

  async function rawCaptures(startRow, endRow) {
    const capturesQuery = await editor.getGrammar().getQuery("highlightsQuery");
    const queryRoot = editor.getSyntaxNodeAtBufferPosition([0, 0], (node) => !node.parent);
    return capturesQuery.captures(queryRoot, {
      startPosition: new Point(startRow, 0),
      endPosition: new Point(endRow, 0),
    });
  }

  function expectLocalTile(captures, maximum) {
    assert.ok(captures.length > 0);
    assert.ok(captures.length <= maximum);
    assert.equal(
      captures.every(({ node }) => node.startPosition.row >= 3000 && node.startPosition.row < 3006),
      true,
    );
  }

  it("keeps a six-row tile local inside a 6000-attribute start tag", async () => {
    const lines = [
      "<root",
      ...Array.from({ length: 6000 }, (_, index) => `  key_${index}="value_${index}"`),
      ">body</root>",
    ];
    await setUp(lines.join("\r\n"));

    expectLocalTile(await rawCaptures(3000, 3006), 70);
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([3000, 2])
        .getScopesArray()
        .includes("entity.other.attribute-name.xml"),
    );
  });

  it("keeps large DTD attribute and content lists leaf-rooted", async () => {
    const attlist = [
      "<!DOCTYPE root [",
      "<!ELEMENT root EMPTY>",
      "<!ATTLIST root",
      ...Array.from({ length: 6000 }, (_, index) => `  key_${index} CDATA #IMPLIED`),
      ">",
      "]>",
      "<root/>",
    ];
    await setUp(attlist.join("\r\n"));
    expectLocalTile(await rawCaptures(3000, 3006), 50);

    const contents = [
      "<!DOCTYPE root [",
      "<!ELEMENT root (",
      ...Array.from({ length: 6000 }, (_, index) => `  child_${index}${index < 5999 ? "|" : ""}`),
      ")>",
      "]>",
      "<root/>",
    ];
    editor.setText(contents.join("\r\n"));
    await languageMode.atTransactionEnd();
    assert.equal(
      editor.getSyntaxNodeAtBufferPosition([0, 0], (node) => !node.parent).hasError,
      false,
    );
    expectLocalTile(await rawCaptures(3000, 3006), 45);
  });

  it("keeps every unbounded XML context rooted on its captured leaf", () => {
    const query = fs.readFileSync(HIGHLIGHTS_PATH, "utf8");

    assert.ok(query.includes('(#is? test.childOfType "STag ETag EmptyElemTag")'));
    assert.ok(query.includes("(#is? test.childOfType AttDef)"));
    assert.ok(query.includes('(#is? test.typeAt "parent.parent contentspec")'));
    assert.doesNotMatch(
      query,
      /^\((?:elementdecl|contentspec|AttlistDecl|AttDef|doctypedecl|STag|ETag|EmptyElemTag)\b/m,
    );
  });
});
