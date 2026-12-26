const { describe, beforeEach, it } = require("node:test");
const assert = require("node:assert/strict");
// XML declarations and ordinary extensions resolve to the Tree-sitter parser.

describe("XML grammar selection", () => {
  beforeEach(async () => {
    await lumine.packages.activatePackage("language-xml");
  });

  function selectedFor(fileName, contents) {
    return lumine.grammars.selectGrammar(fileName, contents);
  }

  it("prefers the Tree-sitter grammar for a file with an XML declaration", () => {
    const grammar = selectedFor("sample.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<a/>\n');

    assert.equal(grammar.scopeName, "text.xml");
    assert.equal(grammar.constructor.name, "TreeSitterGrammar");
  });

  it("prefers the Tree-sitter grammar for a file without one", () => {
    const grammar = selectedFor("sample.xml", "<a/>\n");

    assert.equal(grammar.scopeName, "text.xml");
    assert.equal(grammar.constructor.name, "TreeSitterGrammar");
  });

  it("selects XML for PowerShell formatting and type definitions", () => {
    for (const fileName of ["Custom.Format.ps1xml", "Custom.Types.ps1xml"]) {
      const grammar = selectedFor(fileName, "<Configuration><ViewDefinitions/></Configuration>");
      assert.equal(grammar.scopeName, "text.xml");
      assert.equal(grammar.type, "tree-sitter");
    }
  });

  it("selects XSL files and exposes their conventional injection aliases", () => {
    const grammar = selectedFor(
      "transform.xsl",
      '<xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform" version="1.0"/>',
    );

    assert.equal(grammar.scopeName, "text.xml.xsl");
    assert.equal(grammar.type, "tree-sitter");
    assert.deepEqual(grammar.injectionNames, ["xsl", "xslt"]);
    for (const alias of grammar.injectionNames) {
      assert.equal(lumine.grammars.treeSitterGrammarForLanguageString(alias), grammar);
    }
  });
});
