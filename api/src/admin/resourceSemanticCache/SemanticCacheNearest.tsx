import type { ShowPropertyProps } from 'adminjs';

import { Box, Button, Text, ValueGroup } from '@adminjs/design-system';
import { ApiClient, ViewHelpers } from 'adminjs';
import _ from 'lodash';
import React, { useState } from 'react';

import { StyledLink } from '../components/styledLink.ts';

/** A semantic cache close to the one shown, as the getNearest action of the resource answers it. */
interface NearestSemanticCache {
  _id: string;
  question: string;
  score: number;
}

function SemanticCacheNearest({ record, resource }: Pick<ShowPropertyProps, 'record' | 'resource'>) {
  const [nearest, setNearest] = useState<NearestSemanticCache[]>([]);
  const [totalTokens, setTotalTokens] = useState(0);

  const loadNearest = () => {
    const api = new ApiClient();
    void api
      .recordAction({
        actionName: 'getNearest',
        recordId: record.id,
        resourceId: 'SemanticCache',
      })
      .then((response) => {
        // What the getNearest action of the resource answers: AdminJS types it as any
        setNearest(response.data['nearest'] as NearestSemanticCache[]);
        setTotalTokens(response.data['totalTokens'] as number);
      });
  };

  const h = new ViewHelpers();
  return (
    <Box>
      <Button onClick={loadNearest} type="button" variant="contained">
        Load
      </Button>
      {totalTokens > 0 && (
        <Text style={{ paddingTop: '1em' }}>
          <pre style={{ display: 'inline', padding: '0.5em' }}>
            Total tokens=
            {totalTokens}
          </pre>
        </Text>
      )}
      <ol className="semantic_cache-nearest">
        {nearest.map((item, index) => {
          const href = h.recordActionUrl({
            actionName: 'show',
            recordId: item._id,
            resourceId: resource.id,
          });
          return (
            <li className="semantic_cache-nearest-item" key={item._id}>
              <span className="semantic_cache-nearest-item-index">{index + 1}</span>
              <ValueGroup label="SemanticCache">
                <StyledLink to={href} variant="text">
                  {item._id}
                </StyledLink>
              </ValueGroup>
              <ValueGroup label="distance">{_.round(item.score, 5)}</ValueGroup>
              <ValueGroup label="question">{item.question}</ValueGroup>
            </li>
          );
        })}
      </ol>
    </Box>
  );
}

export default SemanticCacheNearest;
