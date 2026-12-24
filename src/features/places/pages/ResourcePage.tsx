import { useState } from "react";
import { Link } from "react-router";
import { PageBand } from "@/components/ui/Layout";
import { buttonClasses } from "@/components/ui/component-utils";
import { SeoHelmet, SITE_URL, buildFaqPageSchema } from "@/lib/seo";
import { MatchDemo } from "@/features/landing/components/MatchDemo";
import { resources, type Resource } from "../lib/resources";

export function splitCosts([rent, bills, deposit, moving, people]: number[]) {
  if (![rent, bills, deposit, moving, people].every(n => Number.isFinite(n) && n >= 0) ||
      !Number.isSafeInteger(people) || people < 1) return null;
  return { monthly: (rent + bills) / people, upfront: (rent + bills + deposit + moving) / people };
}

function Calculator() {
  const [values, setValues] = useState(["45000", "6000", "90000", "3000", "3"]);
  const cost = splitCosts(values.map(v => v === "" ? NaN : Number(v)));
  const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
  return <section className="rounded-cut-md bg-surface-soft p-6">
    <h2 className="text-h2">Whole household totals</h2>
    <div className="my-5 grid gap-4 sm:grid-cols-2">
      {["Monthly rent (₹)", "Monthly bills (₹)", "Refundable deposit (₹)", "Moving expenses (₹)", "People"].map((label, i) =>
        <label className="grid gap-1 text-body-md" key={label}>{label}
          <input type="number" className="min-w-0 rounded-cut-sm border bg-surface p-3" min={i === 4 ? 1 : 0}
            value={values[i]} onChange={e => setValues(values.map((v, j) => i === j ? e.target.value : v))} />
        </label>)}
    </div>
    <output className="text-body-lg text-pine">{cost
      ? rupees.format(cost.monthly) + " monthly per person · " + rupees.format(cost.upfront) + " per person at move-in"
      : "Enter non-negative expenses and a whole number of people."}</output>
  </section>;
}

export function ResourcePage({ page }: { page: Resource }) {
  const post = ["list-a-room", "replacement-flatmate"].includes(page.slug);
  const url = SITE_URL + "/" + page.slug;
  return <>
    <SeoHelmet title={page.title} description={page.answer} canonicalUrl={url} jsonLd={page.comparison ? buildFaqPageSchema(page.comparison) : undefined}
      breadcrumb={[...(page.slug === "guides" ? [] : [{ name: "Guides", item: SITE_URL + "/guides" }]), { name: page.title, item: url }]} />
    <PageBand title={page.title} description={page.answer} />
    {page.slug === "flatmate-compatibility-test" && <MatchDemo />}
    <div className="page-container max-w-3xl space-y-9 py-12">
      {page.slug === "rent-split-calculator" && <Calculator />}
      {page.sections.map(([heading, body]) => <section key={heading}>
        <h2 className="text-h2 text-ink">{heading}</h2><p className="mt-3 text-body-lg text-ink-2">{body}</p>
      </section>)}
      {page.comparison && <table className="w-full text-left"><caption>Comparison checklist</caption><tbody>
        {page.comparison.map(item => <tr className="border-b" key={item.question}><th scope="row" className="py-4 pr-4">{item.question}</th><td>{item.answer}</td></tr>)}
      </tbody></table>}
      {page.source && <a className="block underline" href={page.source}>Check current offers on {new URL(page.source).hostname}</a>}
      <Link className={buttonClasses("primary")} to={post ? "/post" : "/discover"}>{post ? "Post a room" : "Browse rooms"}</Link>
      <nav aria-label="More guides" className="grid gap-3 border-t pt-6 sm:grid-cols-2">
        {resources.filter(r => r !== page).map(r => <Link className="underline" key={r.slug} to={"/" + r.slug}>{r.title}</Link>)}
      </nav>
    </div>
  </>;
}
