import { Link } from "react-router";
import { BLOG_POSTS } from "../lib/evergreen";
import { useMemo, useState } from "react";
import { SeoHelmet, SITE_URL, buildCollectionPageSchema } from "@/lib/seo";
import { useBlogCategories, useInfiniteBlogPosts } from "@/features/blog/hooks/useBlog";
import { BlogPostCard } from "@/features/blog/components/BlogPostCard";
import { PaperMiniScene } from "@/components/paper/PaperScene";
import { Button } from "@/components/ui/Button";
import { ChoiceChips } from "@/components/ui/ChoiceChips";
import { PageBand } from "@/components/ui/Layout";
import { BlogCardSkeleton } from "@/features/blog/components/BlogCardSkeleton";
import { EmptyState, InlineError } from "@/components/ui/StateViews";

const breadcrumb = [{ name: "Blog", item: `${SITE_URL}/blog` }];

/** Option values carry a prefix so a category named "all" cannot collide with the All guides option. */
const CATEGORY_PREFIX = "category:";

/** Public guides. Readers only ever see published posts; drafts live in admin. */
export function BlogPage() {
  const [category, setCategory] = useState("all");
  const { data: categories } = useBlogCategories();
  // A public reader gets published posts only: sending `status` is a 422.
  const filters = useMemo(
    () => ({ categories: category === "all" ? undefined : [category.slice(CATEGORY_PREFIX.length)] }),
    [category]
  );
  const { data: infiniteData, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteBlogPosts(filters);

  const collectionLd = buildCollectionPageSchema({
    name: "Flatmate Living Guides & Tips",
    description:
      "Expert guides on finding compatible flatmates, navigating rental markets, and building harmonious shared living spaces across India.",
    url: `${SITE_URL}/blog`,
    breadcrumb
  });

  // Flat view of every loaded page. A malformed page contributes nothing.
  const posts = (infiniteData?.pages.flatMap((page) => page?.items ?? []) ?? []).filter(Boolean);
  // A malformed response must not take the page down; topics are optional.
  const topics = Array.isArray(categories) ? categories : [];
  // The filter takes a slug or a name: a category with no slug is filtered by name.
  const categoryOptions = [
    { value: "all", label: "All guides" },
    ...topics.map((c) => ({ value: `${CATEGORY_PREFIX}${c.slug || c.name}`, label: c.name }))
  ];

  return (
    <>
      <SeoHelmet
        title="Flatmate Living Guides & Tips"
        description="Expert guides on finding compatible flatmates, navigating rental markets, and building harmonious shared living spaces across India."
        canonicalUrl={`${SITE_URL}/blog`}
        breadcrumb={breadcrumb}
        jsonLd={collectionLd}
      />

      <PageBand
        title="Guides for shared living"
        description="How to pick a flatmate, read a rent agreement and split the bills without a fight."
        aside={<PaperMiniScene prop="chat" />}
      />

      <div className="page-container page-fade flex flex-col gap-8 py-10 md:py-14">
        {category === "all" && <section>
          <h2 className="text-h2">Start here</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">{Object.values(BLOG_POSTS).map(p =>
            <Link key={p.slug} className="text-body-lg underline" to={"/blog/" + p.slug}>{p.title}</Link>)}</div>
        </section>}
        {topics.length > 0 ? (
          <ChoiceChips label="Guide topics" options={categoryOptions} value={category} onValueChange={setCategory} />
        ) : null}

        {isLoading ? (
          <BlogCardSkeleton count={6} className="grid gap-6 md:grid-cols-2 lg:grid-cols-3" />
        ) : isError ? (
          <InlineError title="Could not load the guides" description="Check your connection and try again." onRetry={() => refetch()} />
        ) : posts.length === 0 ? (
          <div className="paper-grain rounded-hand bg-surface py-6 shadow-xs">
            <EmptyState scene="chat" title="No additional guides yet" description={category === "all" ? "Browse the guides above." : "Try another topic or select All guides."} />
          </div>
        ) : (
          <>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {posts.map((post, index) => (
                <BlogPostCard key={post.id} post={post} index={index} />
              ))}
            </div>
            {hasNextPage ? (
              <div className="flex justify-center">
                <Button variant="secondary" onClick={() => fetchNextPage()} loading={isFetchingNextPage}>
                  More guides
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </>
  );
}
