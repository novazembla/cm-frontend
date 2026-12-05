import { useRouter } from "next/router";
import NextLink from "next/link";
import React from "react";

type ActiveLinkProps = {
  children: React.ReactNode;
  activeClassName?: string;
  target?: string;
  href: string;
  onClick?: (event: MouseEvent) => void;
  props?: any;
  style?: any;
  ref?: React.Ref<HTMLAnchorElement>;
};

// A link that is given the class `active` on its own page. It takes a ref, because a library component that renders it
// as its child (`asChild`) hands it one.
export function ActiveLink({
  children,
  activeClassName = "active",
  href,
  target,
  style = {
    textDecoration: "none",
  },
  ref,
  ...props
}: ActiveLinkProps) {
  const { asPath } = useRouter();

  // pages/index.js will be matched via props.href
  // pages/about.js will be matched via props.href
  // pages/[slug].js will be matched via props.as

  const className =
    asPath === href || asPath === (props as any).as
      ? `${activeClassName}`.trim()
      : undefined;

  return (
    <NextLink
      ref={ref}
      href={href}
      {...{ className, target }}
      onClick={(props as any)?.onClick}
      style={style}
    >
      {children}
    </NextLink>
  );
}
