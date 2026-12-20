import { getTranslations } from "next-intl/server";
import { getDemoPosts } from "../demo-data";

export async function getLocalizedDemoPosts() {
  const t = await getTranslations("Demo");
  return getDemoPosts({
    weekend: t("weekend"),
    walk: t("walk"),
    comments: [t("commentOne"), t("commentTwo"), t("commentThree"), t("commentFour")],
  });
}
