import { useState } from 'react';
import NotFound from '@/pages/NotFound';
import AdvancedBetPreview from '@/pages/AdvancedBetPreview';
import RaceBetPreview from '@/pages/RaceBetPreview';
import { TableFormatContext, type TableFormat } from '@/components/roleta/advanced/TableFormatSwitch';
import { rouletteAdvancedBetUiEnabled } from '@/lib/advancedBetUi';

/** Combined preview: Mesa and Race on one link; the switch changes in place and each keeps its own selections. */
export default function TablesPreview() {
  const initial: TableFormat = new URLSearchParams(window.location.search).get('formato') === 'race' ? 'race' : 'mesa';
  const [format, setFormat] = useState<TableFormat>(initial);
  if (!rouletteAdvancedBetUiEnabled()) return <NotFound />;
  return (
    <TableFormatContext.Provider value={setFormat}>
      <div hidden={format !== 'mesa'}><AdvancedBetPreview /></div>
      <div hidden={format !== 'race'}><RaceBetPreview /></div>
    </TableFormatContext.Provider>
  );
}
