import Reveal from "@/components/base/Reveal";
import SectionHeading from "@/components/base/SectionHeading";
import Button from "@/components/base/Button";
import { scrollToSection } from "@/lib/scroll";
import { imageByKey, srcSetFor } from "@/design/assets";
import { team } from "@/mocks/team";
import Icon from "@/components/base/Icon";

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

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {core.map((member, i) => {
            const image = member.asset ? imageByKey[member.asset] : null;
            return (
              <Reveal key={member.id} delay={i * 70} className="h-full">
                <div className="flex h-full flex-col overflow-hidden rounded-card border border-white/[0.08] bg-background-100">
                  <div className="photo-tone relative aspect-[4/5] w-full">
                    {image ? (
                      <img
                        src={image}
                        srcSet={srcSetFor(image)}
                        sizes="(min-width: 1024px) 420px, 100vw"
                        loading="lazy"
                        decoding="async"
                        alt={`${member.name}, ${member.role} at Nile Flow House`}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-background-200">
                        <span className="flex h-14 w-14 items-center justify-center rounded-md bg-background-100">
                          <Icon name={member.icon} className="text-2xl text-foreground-500" />
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="headline text-[1.05rem] leading-[1.05] text-foreground-950">
                      {member.name}
                    </h3>
                    <p className="mt-1.5 text-[11px] uppercase tracking-[0.14em] text-primary-500">
                      {member.role}
                    </p>
                    <p className="mt-3 flex-1 text-sm leading-relaxed text-foreground-700">{member.bio}</p>
                    {member.links.length > 0 && (
                      <div className="mt-5 flex gap-2">
                        {member.links.map((link) => (
                          <a
                            key={link.label}
                            href={link.href}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex flex-1 items-center justify-center rounded-pill border border-white/[0.12] px-2 py-3 text-[10.5px] uppercase tracking-[0.12em] text-foreground-800 transition-colors hover:border-primary-500/60 hover:text-primary-500"
                          >
                            {link.label}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </Reveal>
            );
          })}

          {/* invite collaborators while a slot in the row is still free */}
          {core.length % 3 !== 0 && (
          <Reveal delay={core.length * 70} className="h-full">
            <div className="flex h-full flex-col overflow-hidden rounded-card border border-white/[0.08] bg-background-100">
              <div className="relative flex aspect-[4/5] w-full items-center justify-center bg-background-200">
                <span
                  className="font-display text-[64px] leading-none text-primary-500"
                  aria-hidden="true"
                >
                  ✦
                </span>
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="headline text-[1.05rem] leading-[1.05] text-foreground-950">
                  Work with us
                </h3>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-foreground-700">
                  Singer, rapper or player? We&apos;re always open to new collaborators.
                </p>
                <Button onClick={() => scrollToSection("contact")} arrow className="mt-5 w-full">
                  Get in touch
                </Button>
              </div>
            </div>
          </Reveal>
          )}
        </div>
      </div>
    </section>
  );
}