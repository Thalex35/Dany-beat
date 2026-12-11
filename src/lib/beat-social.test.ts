import { describe, expect, it } from "vitest";

import { buildBeatSocialMetadata } from "@/lib/beat-social";

describe("buildBeatSocialMetadata", () => {
  it("uses the published beat title, description, cover and canonical URL", () => {
    expect(
      buildBeatSocialMetadata(
        {
          title: "ALIENS",
          slug: "aliens",
          description: "Une production afro drill.",
        },
        "https://dany-beat.vercel.app",
        "https://project.supabase.co/storage/v1/object/public/covers/aliens.jpg",
      ),
    ).toEqual({
      title: "ALIENS | DANY BEATS",
      description: "Une production afro drill.",
      image: "https://project.supabase.co/storage/v1/object/public/covers/aliens.jpg",
      url: "https://dany-beat.vercel.app/beats/aliens",
    });
  });

  it("creates a fallback description when a beat has none", () => {
    expect(
      buildBeatSocialMetadata(
        { title: "ALLIANCE", slug: "alliance", description: null },
        "https://dany-beat.vercel.app",
        "https://dany-beat.vercel.app/icons/app-icon-512.png",
      ).description,
    ).toBe("Découvre ALLIANCE, une nouvelle production musicale signée DANY BEATS.");
  });
});
