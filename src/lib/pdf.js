import { jsPDF } from 'jspdf';

export function exportTripPdf(trip, packing) {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const M = 48;
  const W = doc.internal.pageSize.getWidth();
  let y = M;

  const line = (text, opts = {}) => {
    const { size = 11, bold = false, color = '#1a2438', gap = 14 } = opts;
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(color);
    const wrapped = doc.splitTextToSize(text, W - M * 2);
    if (y + wrapped.length * gap > doc.internal.pageSize.getHeight() - M) {
      doc.addPage();
      y = M;
    }
    doc.text(wrapped, M, y);
    y += wrapped.length * gap;
  };

  const sectionHeader = (t) => {
    y += 8;
    line(t, { size: 14, bold: true, color: '#0f3a5f', gap: 18 });
    doc.setDrawColor('#0d9aa8');
    doc.setLineWidth(1.5);
    doc.line(M, y - 4, M + 60, y - 4);
    y += 6;
  };

  // Title
  line(trip.name || 'My Trip', { size: 22, bold: true, color: '#0a1a2f', gap: 28 });
  line(
    `${trip.destination || '—'}  •  ${trip.checkIn || '?'} → ${trip.checkOut || '?'}`,
    { size: 11, color: '#5a6b80', gap: 18 },
  );

  // Budget
  const totals = computeTotals(trip);
  sectionHeader('Budget');
  line(`Total budget: $${trip.totalBudget || 0}`);
  line(`Hotel (est): $${totals.hotel}`);
  line(`Flights: $${totals.flights}`);
  line(`Activities: $${totals.activities}`);
  line(`Dining: $${totals.dining}`);
  line(`Sights: $${totals.sights}`);
  line(`Total estimated spend: $${totals.total}`, { bold: true });
  const remaining = (trip.totalBudget || 0) - totals.total;
  line(`Remaining: $${remaining}`, {
    bold: true,
    color: remaining < 0 ? '#b3261e' : '#1b8a3a',
  });

  // Hotel
  if (trip.saved.hotel) {
    sectionHeader('Hotel');
    const h = trip.saved.hotel;
    line(h.name, { bold: true });
    if (h.address) line(h.address, { size: 10, color: '#5a6b80' });
    line(`$${h.nightlyRate}/night × ${h.nights} nights = $${h.totalCost}`);
  }

  // Flights
  if (trip.saved.flightCost) {
    sectionHeader('Flights');
    line(`Departure: ${trip.departureAirport || '—'} → ${trip.destination || '—'}`);
    line(`Cost: $${trip.saved.flightCost}`);
  }

  const listSection = (title, items) => {
    if (!items?.length) return;
    sectionHeader(title);
    for (const it of items) {
      line(`• ${it.name}  —  $${it.cost || 0}`, { gap: 14 });
    }
  };
  listSection('Activities', trip.saved.activities);
  listSection('Dining', trip.saved.dining);
  listSection('Sights', trip.saved.sights);

  // Packing list
  if (packing?.categories?.length) {
    sectionHeader('Packing List');
    for (const cat of packing.categories) {
      line(cat.name, { bold: true });
      for (const item of cat.items) line(`  ☐  ${item}`);
      y += 4;
    }
  }

  // Notes
  if (trip.notes?.trim()) {
    sectionHeader('Trip Notes');
    line(trip.notes);
  }

  doc.save(`${slug(trip.name || 'trip')}.pdf`);
}

export function computeTotals(trip) {
  const sum = (arr) => arr.reduce((s, x) => s + (Number(x.cost) || 0), 0);
  const hotel = trip.saved.hotel?.totalCost || 0;
  const flights = Number(trip.saved.flightCost) || 0;
  const activities = sum(trip.saved.activities);
  const dining = sum(trip.saved.dining);
  const sights = sum(trip.saved.sights);
  const total = hotel + flights + activities + dining + sights;
  return { hotel, flights, activities, dining, sights, total };
}

function slug(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'trip';
}
