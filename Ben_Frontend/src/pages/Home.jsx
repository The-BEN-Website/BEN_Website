import React from "react";
import StoreBanner from "../sections/home/StoreBanner";
import Hero from "../sections/home/Hero";
import BirthdayBanner from "../sections/home/BirthdayBanner";
import HscmBanner from "../sections/home/HscmBanner";
import Welcome from "../sections/home/Welcome";
import JoinUs from "../sections/home/JoinUs";
import Branches from "../sections/home/Branches";
import Discipleship from "../sections/home/Discipleship";
import Socials from "../sections/shared/Socials";
import usePageMeta from "../hooks/usePageMeta";
import useStoreOpen from "../hooks/useStoreOpen";

function Home() {
  usePageMeta({});
  const storeOpen = useStoreOpen();
  return (
    <>
      <Hero />
      <BirthdayBanner />
      {storeOpen === true && <StoreBanner />}
      {/* <HscmBanner /> */}
      <Welcome />
      <JoinUs />
      <Branches />
      <Discipleship />
      <Socials />
    </>
  );
}

export default Home;
