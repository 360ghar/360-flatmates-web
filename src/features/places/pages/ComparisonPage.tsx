import { Link, useParams } from "react-router";
import { SeoHelmet, SITE_URL } from "@/lib/seo";
import { buttonClasses } from "@/components/ui/component-utils";
import { EmptyState } from "@/components/ui/StateViews";
import { comparisons } from "../lib/resources";
import { ResourcePage } from "./ResourcePage";

export function ComparisonPage() {
  const { slug } = useParams<{ slug: string }>();
  const comparison = comparisons.find(page => page.slug === "compare/" + slug);

  if (!comparison) {
    return (
      <>
        <SeoHelmet
          title="Comparison Not Found"
          description="This comparison page does not exist. Browse 360 Flatmates to find compatible flatmates and rooms in Bengaluru and Gurugram."
          canonicalUrl={`${SITE_URL}/compare/${slug ?? ""}`}
          noindex
        />
        <div className="page-container page-fade py-16">
          <EmptyState scene="rainCloud" title="We have not compared that yet" description="Browse rooms and see for yourself." />
          <div className="flex justify-center">
            <Link to="/discover" className={buttonClasses("secondary")}>Browse rooms</Link>
          </div>
        </div>
      </>
    );
  }

  return <ResourcePage page={comparison} />;
}
