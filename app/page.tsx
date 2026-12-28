import ScrollSequence from "@/components/ScrollSequence";
import SmoothScroll from "@/components/SmoothScroll";

export default function Page() {
  return (
    <main className="bg-black text-white">
      <SmoothScroll />
      <ScrollSequence
        desktop="https://osmo.b-cdn.net/resource-media/image-sequence-demo/desktop/highres"
        mobile="https://osmo.b-cdn.net/resource-media/image-sequence-demo/mobile/mobile"
        frames={120}
        beats={[
          { text: "Above the noise", from: 0, to: 0.25 },
          { text: "Every scroll moves the camera", from: 0.35, to: 0.65 },
          { text: "You set the pace", from: 0.8 },
        ]}
      />
      <footer className="grid h-[60svh] place-items-center">
        <a href="https://krndsgn.com">Built by Karan, krndsgn.com</a>
      </footer>
    </main>
  );
}