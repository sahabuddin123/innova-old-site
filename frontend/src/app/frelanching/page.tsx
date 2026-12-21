import type { Metadata } from "next";
import Link from "next/link";
import PageBanner from "@/components/PageBanner";
import { T } from "@/components/T";
import { apiFetch, assetUrl } from "@/lib/api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Freelancing",
};

const TOP_MARKETPLACES = [
  "99design.png",
  "cgtrader.png",
  "codecyan.png",
  "codestore.png",
  "cf.png",
  "evanto.png",
  "fiverr.png",
  "freelancer.png",
  "freepik.png",
];

const ALL_MARKETPLACES = [
  "freepik.png",
  "freelancer.png",
  "fiverr.png",
  "evanto.png",
  "cf.png",
  "codecyan.png",
  "codestore.png",
  "cgtrader.png",
  "99design.png",
  "playstore.png",
  "pikbest.png",
  "peopleperhour.png",
  "storyblock.png",
  "toptal.png",
  "upwork.png",
  "vectorstock.png",
  "themeforest.png",
  "graphicever.png",
];

const AUDIENCE_ITEMS = [
  { img: "option1662371472.png", label: "গৃহিণী" },
  { img: "option1662371439.png", label: "চাকুরী প্রত্যাশী" },
  { img: "option1662967888.png", label: "উদ্যোক্তা" },
  { img: "option1662371456.png", label: "ছাত্র-ছাত্রী" },
  { img: "option1662371522.png", label: "প্রবাসী" },
  { img: "option1662371418.png", label: "ফ্রিল্যান্সিং এ আগ্রহী" },
];

export default async function FreelancingPage() {
  let categories: Array<Record<string, unknown>> = [];
  let stories: Array<Record<string, unknown>> = [];

  try {
    const res = await apiFetch<{
      courseCategory?: Array<Record<string, unknown>>;
      course_categories?: Array<Record<string, unknown>>;
      story?: Array<Record<string, unknown>>;
      stories?: Array<Record<string, unknown>>;
    }>("/freelancing");
    categories = res.data?.courseCategory || res.data?.course_categories || [];
    stories = res.data?.story || res.data?.stories || [];
  } catch {
    categories = [];
    stories = [];
  }

  return (
    <>
      <style>{`
        .pgcf_whom_item {
          padding-top: 58px;
          padding-bottom: 34px;
          margin-bottom: 19px;
          text-align: center;
          background: #fff;
          border-radius: 30px;
        }
        .pgcf_whom_item .pgcf_whom_item_icon img {
          margin: 0 auto;
        }
        .pgcf_whom_item .pgcf_whom_item_text p {
          color: #1f1e1e;
          font-size: 22px;
          line-height: 33px;
          padding-top: 22px;
          font-family: "Hind Siliguri", sans-serif;
          font-weight: 600;
        }
        .mp-card {
          background: #fff;
          height: 80px;
          line-height: 50px;
          border-radius: 20px;
          padding: 15px;
          box-shadow: 5px 5px 20px rgba(0, 0, 0, .06);
          margin: 10px 0px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .mp-card img {
          max-height: 44px;
          object-fit: contain;
        }
      `}</style>

      <PageBanner title="ফ্রিল্যান্সিং" titleEn="Freelancing" />

      {/* Section 1: Intro + Video & Freelance Marketplace */}
      <div className="blog-page-section py-120">
        <div className="container">
          <div className="row gy-4 bg-main-25 rounded-16 p-12">
            <div className="col-lg-6">
              <div className="p-40">
                <div className="section-heading text-start">
                  <h3 className="mb-24">ফ্রিল্যান্সিং</h3>
                  <p className="text-justify">
                    বাংলাদেশে আইসিটি ডিভিশনের এক জরিপ থেকে দেখা গেছে, বাংলাদেশে প্রায় ৫ লাখেরও বেশি ফ্রিল্যান্সার বিভিন্ন
                    সেক্টরে কাজ করছেন। স্বাধীনভাবে কাজ করে স্বাবলম্বী হতে ট্রেন্ডি পেশা হিসেবে সবাই ফ্রিল্যান্সিং-কে বেছে
                    নিচ্ছে। এভাবেই বিশ্বজুড়ে প্রায় ১ বিলিয়নেরও বেশি মানুষ ফ্রিল্যান্সিং করছেন। বেশিরভাগ ফ্রিল্যান্সারের গড়
                    মাসিক আয় প্রায় ৪০ হাজারেরও বেশি। ফ্রিল্যান্সিং-এ ক্যারিয়ার গড়তে চাচ্ছেন? ফ্রিল্যান্সার হিসেবে গড়ে
                    তুলতে ইনোভা কম্পিউটার্স বিডি ১২ টিরও বেশি সেক্টরে মানুষকে দক্ষ করে তুলছে।
                  </p>
                </div>
                <div className="animation-video position-relative" style={{ position: "static" }}>
                  <img
                    src="/frontend/v2/assets/images/thumbs/frelanching.jpg"
                    alt="Freelancing"
                    className="border border-white border-3 rounded-16 w-100"
                  />
                  <a
                    href="https://www.youtube.com/watch?v=HLmg1JwKk28"
                    target="_blank"
                    rel="noreferrer"
                    className="play-button w-48 h-48 flex-center bg-main-600 text-white rounded-circle text-xl position-absolute top-50 start-50 translate-middle"
                  >
                    <i className="ph-fill ph-play"></i>
                  </a>
                </div>
              </div>
            </div>

            <div className="col-lg-6">
              <div className="bg-white rounded-16 p-12 border border-neutral-30">
                <div className="p-40">
                  <div className="section-heading">
                    <h3 className="mb-24 text-center">ফ্রিল্যান্স মার্কেটপ্লেস</h3>
                    <p className="text-center">
                      ফ্রিল্যান্স কাজের জন্য রয়েছে বিভিন্ন মার্কেটপ্লেস। আন্তর্জাতিক এসব মার্কেটপ্লেসের প্রত্যেকটি ভিন্ন ভিন্ন
                      নিয়ম মেনে চললেও কাজের সুবিধা রয়েছে সবখানেই।
                    </p>
                  </div>
                  <div className="row">
                    {TOP_MARKETPLACES.map((img) => (
                      <div key={img} className="col-md-4 col-6">
                        <div className="mp-card">
                          <img src={`/frontend/v2/assets/images/marketplace/${img}`} alt={img} />
                        </div>
                      </div>
                    ))}
                    <div className="col-md-12">
                      <div className="text-center pt-12">
                        <a href="#all-marketplaces">12+ প্রতিষ্ঠানের সাথে কাজ করুন</a>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Audience */}
      <div className="blog-page-section">
        <div className="container">
          <div className="row gy-4 bg-main-25 rounded-16 p-30">
            <div className="col-lg-12">
              <h3 className="mb-24">ফ্রিল্যান্সিং যাদের জন্য</h3>
              <div className="row">
                {AUDIENCE_ITEMS.map((item) => (
                  <div key={item.img} className="col-md-4">
                    <div className="pgcf_whom_item">
                      <div className="pgcf_whom_item_icon">
                        <img
                          className="img-fluid"
                          src={`/frontend/v2/assets/images/odiance/${item.img}`}
                          alt={item.label}
                        />
                      </div>
                      <div className="pgcf_whom_item_text">
                        <p>{item.label}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section 3: Popular Freelancing Course Categories */}
      <div className="blog-page-section py-120">
        <div className="container">
          <div className="row gy-4 bg-main-25 rounded-16 p-30">
            <div className="col-lg-12">
              <h3 className="mb-24">ফ্রিল্যান্সিং নিয়ে আমাদের জনপ্রিয় কোর্সসমূহ</h3>
              <div className="row">
                {categories
                  .filter((c) => Number(c.id) !== 8)
                  .map((item) => (
                    <div key={String(item.id)} className="col-md-4 col-lg-3">
                      <div
                        className="card text-center"
                        style={{
                          background: "#fff",
                          height: 157,
                          borderRadius: 20,
                          padding: 15,
                          boxShadow: "5px 5px 20px rgba(0, 0, 0, .06)",
                          margin: "12px 0",
                        }}
                      >
                        <div className="card-img mt-2 d-flex justify-content-center">
                          {Boolean(item.icon) && (
                            <img
                              src={assetUrl(String(item.icon))}
                              alt={String(item.CourseCategoris || "")}
                              style={{ height: 48, objectFit: "contain" }}
                            />
                          )}
                        </div>
                        <div className="card-body">
                          <Link href={`/courses?category=${item.id}`}>
                            <h3 className="text-center" style={{ fontSize: 16 }}>
                              {String(item.CourseCategoris || "")}
                            </h3>
                          </Link>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section 4: 18 Marketplaces */}
      <div id="all-marketplaces" className="blog-page-section">
        <div className="container">
          <div className="row gy-4 bg-main-25 rounded-16 p-30">
            <div className="col-lg-12">
              <h3 className="mb-24">আপনি যেখানে কাজ করতে পারেন</h3>
              <p>বিভিন্ন লোকাল বা রিমোট জবের পাশাপাশি আপনি ফ্রিল্যান্সিং মার্কেটপ্লেস বেছে নিতে পারেন কাজের জন্য।</p>
              <p>স্মার্ট স্যালারি আর স্বচ্ছন্দে কাজের সুযোগ থাকায় যেকোনো এক বা একাধিক মার্কেটপ্লেসের অংশ হতে পারেন সহজেই।</p>
              <div className="row py-30 px-10">
                {ALL_MARKETPLACES.map((img) => (
                  <div key={img} className="col-md-2 col-4">
                    <div className="mp-card">
                      <img src={`/frontend/v2/assets/images/marketplace/${img}`} alt={img} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section 5: Top Rated Freelancers */}
      <div className="blog-page-section py-120">
        <div className="container">
          <div className="row gy-4 bg-main-25 rounded-16 p-30">
            <div className="col-lg-12">
              <h3 className="mb-24">ইনোভা কম্পিউটার্স বিডি এর টপ রেটেড ফ্রিল্যান্সার</h3>
              <div className="row gy-4">
                {stories.map((item, idx) => (
                  <div key={String(item.id || idx)} className="col-lg-4 col-sm-6">
                    <div className="instructor-item scale-hover-item bg-white rounded-16 p-12 h-100 border border-neutral-30">
                      <div className="animation-video position-relative" style={{ position: "static" }}>
                        {Boolean(item.image) && (
                          <img
                            src={assetUrl(String(item.image))}
                            alt=""
                            className="border border-white border-3 w-100 rounded-12"
                          />
                        )}
                        {Boolean(item.video) && (
                          <a
                            href={String(item.video)}
                            target="_blank"
                            rel="noreferrer"
                            className="play-button w-48 h-48 flex-center bg-main-600 text-white rounded-circle text-xl position-absolute top-50 start-50 translate-middle"
                          >
                            <i className="ph-fill ph-play"></i>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
