export function limitStringByDelimitor(
  str: string,
  limit: number,
  delimitor = ' ',
  onward = true,
  maxOnwardSize = 20,
): string {
  const splittedString = str.split(delimitor);
  let res = '';
  let iterator = 0;
  let part = splittedString[iterator];
  while (
    part !== undefined &&
    ((onward && res.length < limit) || (!onward && `${res}${delimitor}${part}`.length < limit))
  ) {
    if (iterator === 0) res += part;
    else res += `${delimitor}${part}`;
    iterator++;
    part = splittedString[iterator];
  }

  return res.slice(0, limit + (onward ? maxOnwardSize : 0));
}

export function genRandomString(length = 10): string {
  const chars = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function sliceAddEllipsis(str: string, maxLength: number): string {
  const slicedString = limitStringByDelimitor(str, maxLength);
  return slicedString.length < str.length ? `${slicedString}...` : slicedString;
}
