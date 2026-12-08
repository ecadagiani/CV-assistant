import React from 'react';

import { FormSpacerBlock } from './styles';

function FormSpacer({ height }: { height: number }) {
  return <FormSpacerBlock style={{ height }} />;
}

export default React.memo(FormSpacer);
