import type { ShowPropertyProps } from 'adminjs';

function SemanticCacheListResponseExample({ record }: Pick<ShowPropertyProps, 'record'>) {
  // The params of a record: AdminJS types them as any
  return record.params['responses.0.response'] as string | undefined;
}

export default SemanticCacheListResponseExample;
