describe("My First Test", () => {
  it("Does not do much!", () => {
    cy.visit("/");
  });

  it("keeps the image after clicking the canvas", () => {
    cy.visit("/");

    // Only one Fabric wrapper must exist (no StrictMode duplication).
    cy.get(".canvas-container").should("have.length", 1);

    const hasContent = ($canvas) => {
      const canvas = $canvas[0];
      const ctx = canvas.getContext("2d");
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      return data.some((value) => value !== 0);
    };

    // Image is drawn on the lower canvas (retries until the image loads).
    cy.get("canvas.lower-canvas").should(($canvas) => {
      expect(hasContent($canvas), "canvas has image content").to.equal(true);
    });

    cy.get("canvas.upper-canvas").click("center");

    // Image is still present after the click.
    cy.get(".canvas-container").should("have.length", 1);
    cy.get("canvas.lower-canvas").should(($canvas) => {
      expect(hasContent($canvas), "canvas still has image content").to.equal(
        true,
      );
    });
  });
});
