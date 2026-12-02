import Reveal from "@/components/base/Reveal";
import SectionHeading from "@/components/base/SectionHeading";
import { scrollToSection } from "@/lib/scroll";
import { imageByKey, srcSetFor } from "@/design/assets";
import { team } from "@/mocks/team";
import Icon from "@/components/base/Icon";

const LINK_ICON: Record<string, string> = {
  Spotify: "ri-spotify-fill",
  Instagram: "ri-instagram-line",
  YouTube: "ri-youtube-line",
  TikTok: "ri-tiktok-line",
};

export default function TeamSection() {
  const core = team.filter((m) => m.group === "core");

  return (
    <section id="team" className="scroll-mt-24 bg-background-100/40 py-16 md:py-24">
      <div className="content-shell">
        <SectionHeading
          label="The team"
          title={
            <>
              Who you&apos;ll <em>work with</em>
            </>
          }
        />

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {core.map((member, i) => {
            const image = member.asset ? imageByKey[member.asset] : null;
            const [main, ...rest] = member.links;
            return (
              <Reveal key={member.id} delay={i * 70} className="h-full">
                <div className="group flex h-full flex-col overflow-hidden rounded-[20px] border border-white/[0.08] bg-background-100">
                  <div className="relative aspect-square w-full overflow-hidden">
                    {image ? (
                      <img
                        src={image}
                        srcSet={srcSetFor(image)}
                        sizes="(min-width: 1024px) 420px, 100vw"
                        loading="lazy"
                        decoding="async"
                        alt={`${member.name}, ${member.role} at Nile Flow House`}
                        className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-background-200">
                        <Icon name={member.icon} className="text-3xl text-foreground-500" />
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-b from-transparent to-background-100" />
                    {member.tag && (
                      <span className="absolute left-3.5 top-3.5 rounded-pill bg-background-50/70 px-3 py-1 text-[11.5px] text-foreground-950 backdrop-blur-sm">
                        {member.tag}
                      </span>
                    )}
                  </div>
                  <div className="relative -mt-7 flex flex-1 flex-col px-5 pb-5">
                    <h3 className="headline text-[1.2rem] leading-[1.05] text-foreground-950">{member.name}</h3>
                    <p className="mt-1.5 text-[11px] uppercase tracking-[0.12em] text-primary-500">{member.role}</p>
                    <p className="mt-3 flex-1 text-sm leading-relaxed text-foreground-700">{member.bio}</p>
                    {main && (
                      <div className="mt-5 flex items-center gap-2">
                        <a
                          href={main.href}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-pill bg-primary-500 px-4 text-sm font-semibold text-background-50 transition-colors hover:bg-primary-400"
                        >
                          <Icon name={LINK_ICON[main.label] ?? "ri-arrow-right-up-line"} className="text-base" />
                          {main.label === "Spotify" ? "Listen" : "Follow"}
                        </a>
                        {rest.map((link) => (
                          <a
                            key={link.label}
                            href={link.href}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`${member.name} on ${link.label}`}
                            title={link.label}
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/[0.12] text-foreground-900 transition-colors hover:border-primary-500 hover:text-primary-500"
                          >
                            <Icon name={LINK_ICON[link.label] ?? "ri-arrow-right-up-line"} className="text-base" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </Reveal>
            );
          })}

          {/* always invite new collaborators */}
          <Reveal delay={core.length * 70} className="h-full">
            <div className="flex h-full flex-col overflow-hidden rounded-[20px] border border-white/[0.08] bg-background-100">
              <div className="relative flex aspect-square w-full items-center justify-center bg-gradient-to-br from-primary-500/[0.18] to-background-100">
                <span className="font-display text-[64px] leading-none text-primary-500" aria-hidden="true">✦</span>
              </div>
              <div className="relative -mt-7 flex flex-1 flex-col px-5 pb-5">
                <h3 className="headline text-[1.2rem] leading-[1.05] text-foreground-950">Work with us</h3>
                <p className="mt-1.5 text-[11px] uppercase tracking-[0.12em] text-primary-500">Open call</p>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-foreground-700">
                  Singer, rapper or player? We&apos;re always open to new collaborators.
                </p>
                <button
                  type="button"
                  onClick={() => scrollToSection("contact")}
                  className="mt-5 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-pill bg-primary-500 px-5 text-sm font-semibold text-background-50 transition-colors hover:bg-primary-400"
                >
                  Get in touch
                  <Icon name="ri-arrow-right-up-line" className="text-base" />
                </button>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}