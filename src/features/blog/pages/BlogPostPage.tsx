import { BLOG_POSTS as BLOG_CONTENT } from "../lib/evergreen";
import { useParams, Link } from "react-router";
import { SeoHelmet, SITE_URL, buildArticleSchema, buildHowToSchema, buildSpeakableSchema } from "@/lib/seo";
import { buttonClasses } from "@/components/ui/component-utils";
import { FullPageMessage } from "@/components/ui/FullPageMessage";
import { ArticleLayout, renderArticleText } from "@/features/blog/components/ArticleLayout";
import { BlogPostPage as DynamicBlogPostPage } from "./DynamicBlogPostPage";

/**
 * Public-facing blog post route. The new system serves posts via the
 * `BlogPostPage` from `app/` backed by `/blog/posts/{id}`. This shim
 * delegates to that page for fresh slugs, and falls back to the legacy
 * hardcoded dictionary (the `BLOG_CONTENT` map below) for older posts
 * that have not yet been migrated to the backend.
 */
export function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  if (!slug) return null;
  // The legacy map covers a finite, pre-migration set of slugs. Anything
  // else routes through the dynamic page which fetches from the backend.
  if (Object.hasOwn(BLOG_CONTENT, slug)) {
    return <LegacyBlogPostPage />;
  }
  return <DynamicBlogPostPage />;
}

function LegacyBlogPostPage() {
  const { slug } = useParams<{ slug: string; }>();
  const post = BLOG_CONTENT[slug || ""];

  if (!post) {
    return (
      <>
        <SeoHelmet
          title="Post Not Found"
          description="This blog post does not exist or has been moved. Browse the 360 Flatmates blog for flatmate living guides and tips."
          canonicalUrl={`${SITE_URL}/blog/${slug ?? ""}`}
          noindex
        />
        <FullPageMessage
          scene="magnifier"
          title="This guide is not here"
          description="It may have moved. The rest of the guides are one tap away."
          action={<Link to="/blog" className={buttonClasses("secondary")}>All guides</Link>}
        />
      </>
    );
  }

  const url = `${SITE_URL}/blog/${slug}`;

  const articleLd = buildArticleSchema({
    headline: post.title,
    description: post.excerpt,
    image: post.image,
    datePublished: post.publishDate,
    url,
  });

  // HowTo schema for genuinely instructional posts.
  const howToLd = slug === "how-to-find-compatible-flatmates"
    ? buildHowToSchema({
        name: "How to Find Compatible Flatmates",
        description: "A structured process for evaluating flatmate compatibility before moving in together.",
        totalTime: "P1D",
        steps: [
          { name: "Understand your own preferences", text: "Reflect on your sleep schedule, cleanliness standards, food habits, guest policy, work style, and lifestyle preferences before evaluating others." },
          { name: "Use a structured questionnaire", text: "Ask specific questions about each of the seven compatibility dimensions rather than relying on vibes alone." },
          { name: "Schedule a visit", text: "Meet in person at the property to assess the actual living conditions and the potential flatmate." },
          { name: "Check references", text: "Where possible, talk to their previous flatmates to validate what you've been told." },
          { name: "Start with a trial period", text: "Agree a month-to-month arrangement first so you can test compatibility before a long-term commitment." },
        ],
      })
    : slug === "room-inspection-checklist"
      ? buildHowToSchema({
          name: "How to Inspect a Room Before Renting",
          description: "A step-by-step inspection process to catch hidden issues before you sign a rental agreement.",
          totalTime: "PT1H",
          steps: [
            { name: "Check plumbing and water pressure", text: "Turn on taps and showers, verify geyser functionality, and look for leakage or dampness stains on walls and under sinks." },
            { name: "Test electrical outlets and appliances", text: "Verify power sockets near the bed and desk work, confirm society power backup, and test shared appliances like the fridge and washing machine." },
            { name: "Check mobile network and internet", text: "Walk around the room checking signal strength and ask which ISPs and fiber connections are available in the building." },
            { name: "Inspect security and locks", text: "Test door locks, window latches, and confirm whether CCTV and a security guard are present at the society gate." },
            { name: "Review the agreement and deposit terms", text: "Read the rental agreement carefully, confirm the deposit split, notice period, and what is included in the rent." },
          ],
        })
      : null;

  const speakableLd = buildSpeakableSchema(["article h1", "article .excerpt"], url);

  return (
    <>
      <SeoHelmet
        title={post.title}
        description={post.excerpt}
        canonicalUrl={url}
        ogImage={post.image}
        ogType="article"
        breadcrumb={[{ name: "Blog", item: `${SITE_URL}/blog` }, { name: post.title, item: url }]}
        jsonLd={howToLd ? [articleLd, howToLd, speakableLd] : [articleLd, speakableLd]}
      />

      <ArticleLayout title={post.title} excerpt={post.excerpt} topic={post.category} meta={`${post.date} · ${post.readTime}`} image={post.image}>
        {renderArticleText(post.content)}
      </ArticleLayout>
    </>
  );
}
