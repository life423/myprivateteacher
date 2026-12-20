import { useState } from 'react';
import { Ticks } from '../SitePage.jsx';
import { FreeToolFrame, H2, NumberField, num, P } from './FreeToolFrame.jsx';
import { incomeAt, tutoringRate } from './freeToolMath.js';

// Free tutoring rate calculator: what to charge per session to reach an income, after costs,
// cancellations and the unpaid time around each session. Plain arithmetic, no market rates.
const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;

export default function TutoringRateCalculatorPage() {
  const [income, setIncome] = useState('40000');
  const [costs, setCosts] = useState('1500');
  const [sessionsPerWeek, setSessionsPerWeek] = useState('15');
  const [sessionMinutes, setSessionMinutes] = useState('60');
  const [unpaidMinutes, setUnpaidMinutes] = useState('15');
  const [weeksPerYear, setWeeksPerYear] = useState('44');
  const [cancelledPercent, setCancelledPercent] = useState('5');
  const [tryRate, setTryRate] = useState('');

  const plan = {
    income: num(income), costs: num(costs || '0'), sessionsPerWeek: num(sessionsPerWeek), weeksPerYear: num(weeksPerYear),
    sessionMinutes: num(sessionMinutes), unpaidMinutes: num(unpaidMinutes || '0'), cancelledPercent: num(cancelledPercent || '0'),
  };
  const result = tutoringRate(plan);
  const tried = result && tryRate !== '' ? incomeAt(num(tryRate), plan) : null;

  return (
    <FreeToolFrame
      id='tutoring-rate-calculator'
      title='Tutoring rate calculator'
      intro='Work out what to charge per session to earn what you need, after your costs, the sessions that get cancelled, and the time you spend planning. Free, no sign-up.'
      after={<HowTo />}
    >
      <div className='grid gap-8 lg:grid-cols-[1fr_minmax(0,22rem)]'>
        <div className='grid content-start gap-4 sm:grid-cols-2'>
          <NumberField id='rt-income' label='Yearly income goal' hint='Before tax' prefix='$' step={1000} value={income} onChange={setIncome} />
          <NumberField id='rt-costs' label='Yearly business costs' hint='Software, materials, training, insurance' prefix='$' step={100} value={costs} onChange={setCosts} />
          <NumberField id='rt-sessions' label='Sessions a week' value={sessionsPerWeek} onChange={setSessionsPerWeek} />
          <NumberField id='rt-weeks' label='Weeks you teach a year' hint='Leave out holidays and breaks' max={52} value={weeksPerYear} onChange={setWeeksPerYear} />
          <NumberField id='rt-length' label='Session length' suffix='min' step={5} value={sessionMinutes} onChange={setSessionMinutes} />
          <NumberField id='rt-unpaid' label='Unpaid time per session' hint='Planning, notes, messages' suffix='min' step={5} value={unpaidMinutes} onChange={setUnpaidMinutes} />
          <NumberField id='rt-cancel' label='Sessions cancelled' hint='And not paid for' suffix='%' max={99} value={cancelledPercent} onChange={setCancelledPercent} />
        </div>
        <div aria-live='polite' className='flex flex-col rounded-2xl bg-paper p-6'>
          <p className='text-base font-semibold text-slate-600'>Charge per session</p>
          <p className='mt-1 font-head text-[4rem] font-bold leading-none tabular-nums'>{result ? money(result.perSession) : '–'}</p>
          {result ? (
            <dl className='mt-5 grid gap-2 text-base'>
              <Row term='Per hour of teaching' value={money(result.perTeachingHour)} />
              <Row term='Per hour of all your work' value={money(result.perWorkingHour)} />
              <Row term='Hours of work a week' value={result.hoursPerWeek} />
              <Row term='Paid sessions a year' value={result.paidSessions.toLocaleString('en-US')} />
            </dl>
          ) : (
            <p className='mt-3 text-base text-slate-600'>Fill in every box to see your rate.</p>
          )}
          {result && (
            <div className='mt-6 border-t border-paper-edge pt-5'>
              <NumberField id='rt-try' label='Try a rate per session' prefix='$' value={tryRate} onChange={setTryRate} />
              {tried !== null && (
                <p className='mt-3 text-base'>That brings in about <b>{money(tried)}</b> a year, before tax and after costs.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </FreeToolFrame>
  );
}

function Row({ term, value }) {
  return (
    <div className='flex justify-between gap-4 border-b border-paper-edge pb-2'>
      <dt className='text-slate-600'>{term}</dt>
      <dd className='font-semibold tabular-nums'>{value}</dd>
    </div>
  );
}

function HowTo() {
  return (
    <>
      <H2>How the rate is worked out</H2>
      <P>Your income goal and your yearly costs are added together, then shared across the sessions you will actually be paid for: sessions a week, times the weeks you teach, less the share that get cancelled. The result is rounded up to the next dollar.</P>
      <P>The hourly figures show what that rate means for your time. Per hour of teaching counts only the sessions. Per hour of all your work also counts the planning, notes and messages around each one, which is the truer picture.</P>
      <H2>Things tutors often forget</H2>
      <Ticks
        className='mt-4 text-lg'
        items={[
          'Weeks off: school holidays, summer, sick days and your own vacation',
          'Late cancellations and no-shows, unless your policy charges for them',
          'Time spent planning lessons, writing notes and answering parents',
          'Taxes: if you work for yourself, set some of each payment aside',
          'Training, materials, software and liability insurance',
        ]}
      />
      <P>This calculator does the arithmetic only. It doesn't know what tutors charge where you live, so compare your result with others who have similar training in your area.</P>
    </>
  );
}
