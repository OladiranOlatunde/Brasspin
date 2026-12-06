import { renderToStaticMarkup as render } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/kit/card";
import { StatusBadge } from "@/components/kit/status-badge";
import { InlineNotice } from "@/components/kit/inline-notice";
import { EmptyState } from "@/components/kit/empty-state";
import { FormField } from "@/components/kit/form-field";

describe("render check", () => {
  it("button states", () => {
    const idle = render(<Button>Publish offer</Button>);
    expect(idle).toContain('type="button"');
    expect(idle).not.toContain("disabled");
    const loading = render(<Button loading loadingLabel="Publishing…">Publish offer</Button>);
    expect(loading).toContain("disabled");
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain("animate-spin");
    expect(loading).toContain("Publishing…");
    expect(loading).toContain("Publish offer");
    const off = render(<Button disabled>Publish offer</Button>);
    expect(off).toContain("disabled");
    expect(off).not.toContain("aria-busy");
  });

  it("input states", () => {
    expect(render(<Input invalid aria-describedby="x" />)).toContain('aria-invalid="true"');
    expect(render(<Input disabled />)).toContain("disabled");
    const loading = render(<Input loading />);
    expect(loading).not.toContain("<input");
    expect(loading).toContain('aria-hidden="true"');
    expect(render(<Textarea loading />)).not.toContain("<textarea");
  });

  it("form field wiring", () => {
    const withError = render(
      <FormField label="Pitch" helper="Say it" error="Too short" counter={{ current: 9, max: 10 }}>
        {(c) => <Input {...c} />}
      </FormField>,
    );
    expect(withError).toContain("Too short");
    expect(withError).not.toContain("Say it");
    expect(withError).toContain('aria-invalid="true"');
    expect(withError).toContain('aria-live="polite"');
    expect(withError).toContain("9 / 10");
    expect(withError).toMatch(/aria-describedby="([^"]+)-error"/);
    const helperOnly = render(
      <FormField label="Pitch" helper="Say it" counter={{ current: 1, max: 10 }}>
        {(c) => <Input {...c} />}
      </FormField>,
    );
    expect(helperOnly).toContain("Say it");
    expect(helperOnly).not.toContain("1 / 10");
    const loading = render(<FormField label="Pitch" loading>{(c) => <Input {...c} />}</FormField>);
    expect(loading).toContain("Pitch");
    expect(loading).not.toContain("<input");
  });

  it("empty states allow a page-level heading", () => {
    expect(render(<EmptyState headingLevel="h1" title="Missing page" body="Try again." />)).toContain("<h1");
  });

  it("card states use level-two headings unless nested under a level-two section", () => {
    expect(render(<Card>Body</Card>)).toContain("Body");
    expect(render(<Card state={{ status: "loading" }}>Body</Card>)).not.toContain("Body");
    expect(render(<Card state={{ status: "loading" }} />)).toContain('aria-busy="true"');
    const empty = render(<Card state={{ status: "empty", title: "Nothing", body: "Why", action: <button type="button">Go</button> }} />);
    expect(empty).toContain("<h2");
    expect(render(<Card emptyHeadingLevel="h3" state={{ status: "empty", title: "No offers", body: "Try another filter." }} />)).toContain("<h3");
    expect(empty).toContain("Go");
    const err = render(<Card state={{ status: "error", message: "Failed" }} />);
    expect(err).toContain('role="alert"');
  });

  it("badge and notices", () => {
    const badge = render(<StatusBadge tone="verified" />);
    expect(badge).toContain("Verified");
    expect(badge).toContain("<svg");
    expect(badge).toContain("bg-verified-tint");
    expect(render(<StatusBadge tone="verified" loading />)).not.toContain("Verified");
    expect(render(<InlineNotice tone="info">Hello</InlineNotice>)).toContain("<svg");
    expect(render(<EmptyState title="T" body="B" />)).toContain("<h2");
  });
});
