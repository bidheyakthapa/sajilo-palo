/** Reads one cookie from the Cookie header, which looks like 'theme=dark; session=9f3c'. */
export function readCookie(request, name) {
  const cookies = request.headers.get('cookie')?.split('; ') ?? [];
  const cookie = cookies.find((text) => text.startsWith(`${name}=`));
  return cookie?.slice(name.length + 1);
}
