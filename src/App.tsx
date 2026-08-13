import { useEffect, useMemo, useState } from 'react';
import {
  ActionGroup,
  Alert,
  AlertActionCloseButton,
  AlertGroup,
  Button,
  Card,
  CardBody,
  CardTitle,
  DataList,
  DataListCell,
  DataListItem,
  DataListItemCells,
  DataListItemRow,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Form,
  FormGroup,
  FormSelect,
  FormSelectOption,
  Label,
  Masthead,
  MastheadBrand,
  MastheadContent,
  MastheadMain,
  Nav,
  NavItem,
  NavList,
  NumberInput,
  Page,
  PageSection,
  PageSidebar,
  PageSidebarBody,
  SearchInput,
  TextInput,
  Title,
  Toolbar,
  ToolbarContent,
  ToolbarItem
} from '@patternfly/react-core';
import { SortByDirection, Table, Tbody, Td, Th, Thead, Tr, type ISortBy } from '@patternfly/react-table';
import {
  Chart,
  ChartAxis,
  ChartDonut,
  ChartGroup,
  ChartLine,
  ChartThemeColor,
  ChartTooltip,
  ChartVoronoiContainer
} from '@patternfly/react-charts/victory';
import { t_global_spacer_400 } from '@patternfly/react-tokens';
import BellIcon from '@patternfly/react-icons/dist/esm/icons/bell-icon';
import ChartLineIcon from '@patternfly/react-icons/dist/esm/icons/chart-line-icon';
import ExchangeAltIcon from '@patternfly/react-icons/dist/esm/icons/exchange-alt-icon';
import HistoryIcon from '@patternfly/react-icons/dist/esm/icons/history-icon';
import WalletIcon from '@patternfly/react-icons/dist/esm/icons/wallet-icon';
import {
  activity,
  allocationData,
  formatCurrency,
  formatPercent,
  holdings,
  portfolioSeries,
  portfolioSummary
} from './data';

type Screen = 'overview' | 'holdings' | 'activity' | 'trade';

type TradeDraft = {
  side: 'Buy' | 'Sell';
  orderType: 'Market' | 'Limit';
  symbol: string;
  quantity: number;
  limitPrice: string;
  timeInForce: 'Day' | 'Good till canceled';
};

type RuleResults = Record<string, string>;

type GovernanceViolation = {
  rule: string;
  result: string;
  file: string;
  line: number;
  found: string;
  reason: string;
  suggestedCorrection?: string;
};

type GovernanceException = {
  id: string;
  rule: string;
  status: string;
  component: string | null;
  affectedArea: string | null;
  reason: string;
  expiresAt: string;
};

type GovernanceCommandRun = {
  label: string;
  command: string;
  status: 'PASS' | 'FAIL';
  exitCode: number;
  completedAt: string;
  durationMs: number;
};

type GovernanceReport = {
  generatedAt: string;
  governance: {
    overall: string;
    design: {
      overall: string;
      ruleResults: RuleResults;
      violations: GovernanceViolation[];
      unknowns: GovernanceViolation[];
      approvedExceptions: GovernanceException[];
    };
    content: {
      overall: string;
      ruleResults: RuleResults;
      violations: GovernanceViolation[];
      unknowns: GovernanceViolation[];
    };
  };
  testHistory: Array<{
    id: string;
    commands: GovernanceCommandRun[];
  }>;
};

const navItems: Array<{ id: Screen; label: string; icon: React.ReactNode }> = [
  { id: 'overview', label: 'Portfolio Overview', icon: <ChartLineIcon /> },
  { id: 'holdings', label: 'Holdings', icon: <WalletIcon /> },
  { id: 'activity', label: 'Activity', icon: <HistoryIcon /> },
  { id: 'trade', label: 'Trade Ticket', icon: <ExchangeAltIcon /> }
];

const projectName = 'patternfly-investing-dashboard-poc';

const initialTrade: TradeDraft = {
  side: 'Buy',
  orderType: 'Market',
  symbol: 'VTI',
  quantity: 1,
  limitPrice: '',
  timeInForce: 'Day'
};

export function App() {
  if (window.location.pathname === '/governance-review') {
    return <GovernanceReviewApp />;
  }

  return <DashboardApp />;
}

function DashboardApp() {
  const [activeScreen, setActiveScreen] = useState<Screen>('overview');
  const [search, setSearch] = useState('');
  const [tradeDraft, setTradeDraft] = useState<TradeDraft>(initialTrade);
  const [showTradeAlert, setShowTradeAlert] = useState(false);

  const filteredHoldings = useMemo(
    () =>
      holdings.filter((holding) => {
        const normalizedSearch = search.toLowerCase();
        return (
          holding.symbol.toLowerCase().includes(normalizedSearch) ||
          holding.name.toLowerCase().includes(normalizedSearch)
        );
      }),
    [search]
  );

  const masthead = (
    <Masthead>
      <MastheadMain>
        <MastheadBrand>
          <span className="app-brand">Investing dashboard POC</span>
        </MastheadBrand>
      </MastheadMain>
      <MastheadContent>
        <Button variant="plain" aria-label="Notifications" icon={<BellIcon />} />
      </MastheadContent>
    </Masthead>
  );

  const sidebar = (
    <PageSidebar>
      <PageSidebarBody>
        <Nav aria-label="Primary navigation">
          <NavList>
            {navItems.map((item) => (
              <NavItem
                key={item.id}
                itemId={item.id}
                isActive={activeScreen === item.id}
                preventDefault
                icon={item.icon}
                onClick={() => setActiveScreen(item.id)}
              >
                {item.label}
              </NavItem>
            ))}
          </NavList>
        </Nav>
      </PageSidebarBody>
    </PageSidebar>
  );

  return (
    <Page masthead={masthead} sidebar={sidebar} mainAriaLabel="Investing dashboard">
      <AlertGroup isToast isLiveRegion>
        {showTradeAlert && (
          <Alert
            title="Mock order staged"
            variant="success"
            timeout={5000}
            actionClose={<AlertActionCloseButton onClose={() => setShowTradeAlert(false)} />}
          >
            This proof of concept does not place live trades.
          </Alert>
        )}
      </AlertGroup>
      <PageSection hasBodyWrapper={false}>
        {activeScreen === 'overview' && <PortfolioOverview onTradeClick={() => setActiveScreen('trade')} />}
        {activeScreen === 'holdings' && (
          <HoldingsScreen search={search} onSearchChange={setSearch} filteredHoldings={filteredHoldings} />
        )}
        {activeScreen === 'activity' && <ActivityScreen />}
        {activeScreen === 'trade' && (
          <TradeTicket
            draft={tradeDraft}
            onDraftChange={setTradeDraft}
            onSubmit={() => setShowTradeAlert(true)}
          />
        )}
      </PageSection>
    </Page>
  );
}

function GovernanceReviewApp() {
  const masthead = (
    <Masthead>
      <MastheadMain>
        <MastheadBrand>
          <span className="app-brand">Governance Review</span>
        </MastheadBrand>
      </MastheadMain>
    </Masthead>
  );

  return (
    <Page masthead={masthead} mainAriaLabel="Governance Review">
      <PageSection hasBodyWrapper={false}>
        <GovernanceReviewScreen />
      </PageSection>
    </Page>
  );
}

function PortfolioOverview({ onTradeClick }: { onTradeClick: () => void }) {
  return (
    <main className="screen" style={{ gap: t_global_spacer_400.var }}>
      <header className="screen-header">
        <Title headingLevel="h1" size="2xl">
          Portfolio Overview
        </Title>
        <Button
          variant="primary"
          onClick={onTradeClick}
          style={{ backgroundColor: 'hotpink', borderColor: 'hotpink' }}
        >
          Trade
        </Button>
      </header>
      <section className="overview-grid" aria-label="Portfolio summary">
        <Card>
          <CardTitle>Total portfolio value</CardTitle>
          <CardBody>
            <div className="metric-value">{formatCurrency(portfolioSummary.value)}</div>
            <Label color="green">{formatPercent(portfolioSummary.dayChangePercent)} today</Label>
          </CardBody>
        </Card>
        <Card>
          <CardTitle>Cash available</CardTitle>
          <CardBody>
            <div className="metric-value">{formatCurrency(portfolioSummary.cash)}</div>
            <Label color="blue">Ready to trade</Label>
          </CardBody>
        </Card>
        <Card>
          <CardTitle>Total gain</CardTitle>
          <CardBody>
            <div className="metric-value">{formatCurrency(portfolioSummary.totalGain)}</div>
            <Label color="green">{portfolioSummary.riskProfile}</Label>
          </CardBody>
        </Card>
      </section>
      <section className="dashboard-grid" aria-label="Portfolio analytics">
        <Card>
          <CardTitle>Portfolio value trend</CardTitle>
          <CardBody>
            <div className="chart-frame">
              <Chart
                ariaDesc="Mock portfolio value over six months"
                ariaTitle="Portfolio value trend"
                containerComponent={
                  <ChartVoronoiContainer
                    labels={({ datum }) => `${datum.x}: ${formatCurrency(Number(datum.y))}`}
                    labelComponent={<ChartTooltip />}
                  />
                }
                domainPadding={{ x: 18, y: 20 }}
                height={260}
                padding={{ bottom: 45, left: 70, right: 30, top: 20 }}
                width={720}
              >
                <ChartAxis />
                <ChartAxis dependentAxis tickFormat={(tick) => `$${Number(tick) / 1000}k`} />
                <ChartGroup>
                  <ChartLine data={portfolioSeries} />
                </ChartGroup>
              </Chart>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardTitle>Allocation</CardTitle>
          <CardBody>
            <div className="donut-frame">
              <ChartDonut
                ariaDesc="Mock allocation by holding"
                ariaTitle="Portfolio allocation"
                constrainToVisibleArea
                data={allocationData}
                height={260}
                labels={({ datum }) => `${datum.x}: ${datum.y}%`}
                legendData={allocationData.map((datum) => ({ name: `${datum.x} ${datum.y}%` }))}
                legendOrientation="vertical"
                legendPosition="right"
                padding={{ bottom: 20, left: 20, right: 150, top: 20 }}
                themeColor={ChartThemeColor.multiOrdered}
                width={420}
              />
            </div>
          </CardBody>
        </Card>
      </section>
    </main>
  );
}

function HoldingsScreen({
  search,
  onSearchChange,
  filteredHoldings
}: {
  search: string;
  onSearchChange: (value: string) => void;
  filteredHoldings: typeof holdings;
}) {
  return (
    <main className="screen" style={{ gap: t_global_spacer_400.var }}>
      <header className="screen-header">
        <Title headingLevel="h1" size="2xl">
          Holdings
        </Title>
        <Button variant="primary" onClick={() => onSearchChange('')}>
          Reset filters
        </Button>
      </header>
      <Card>
        <Toolbar clearAllFilters={() => onSearchChange('')}>
          <ToolbarContent>
            <ToolbarItem>
              <SearchInput
                aria-label="Search holdings"
                placeholder="Search holdings"
                value={search}
                onChange={(_event, value) => onSearchChange(value)}
                onClear={() => onSearchChange('')}
              />
            </ToolbarItem>
          </ToolbarContent>
        </Toolbar>
        <Table aria-label="Holdings table">
          <Thead>
            <Tr>
              <Th>Symbol</Th>
              <Th>Name</Th>
              <Th>Quantity</Th>
              <Th>Price</Th>
              <Th>Day change</Th>
              <Th>Market value</Th>
              <Th>Allocation</Th>
            </Tr>
          </Thead>
          <Tbody>
            {filteredHoldings.map((holding) => (
              <Tr key={holding.symbol}>
                <Td dataLabel="Symbol">
                  <strong>{holding.symbol}</strong>
                </Td>
                <Td dataLabel="Name">{holding.name}</Td>
                <Td dataLabel="Quantity" className="number-cell">
                  {holding.quantity}
                </Td>
                <Td dataLabel="Price" className="number-cell">
                  {formatCurrency(holding.price)}
                </Td>
                <Td dataLabel="Day change" className="number-cell">
                  <Label color={holding.dayChange >= 0 ? 'green' : 'red'}>{formatPercent(holding.dayChange)}</Label>
                </Td>
                <Td dataLabel="Market value" className="number-cell">
                  {formatCurrency(holding.marketValue)}
                </Td>
                <Td dataLabel="Allocation" className="number-cell">
                  {holding.allocation.toFixed(1)}%
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      </Card>
    </main>
  );
}

function ActivityScreen() {
  return (
    <main className="screen" style={{ gap: t_global_spacer_400.var }}>
      <Title headingLevel="h1" size="2xl">
        Activity
      </Title>
      <DataList aria-label="Recent account activity" isCompact>
        {activity.map((item) => (
          <DataListItem key={item.id} aria-labelledby={`${item.id}-title`}>
            <DataListItemRow>
              <DataListItemCells
                dataListCells={[
                  <DataListCell key="activity">
                    <span id={`${item.id}-title`} className="activity-title">
                      {item.description}
                    </span>
                    <span className="activity-meta">
                      {item.type} - {new Date(item.timestamp).toLocaleString()}
                    </span>
                  </DataListCell>,
                  <DataListCell key="amount" className="number-cell">
                    {formatCurrency(item.amount)}
                  </DataListCell>,
                  <DataListCell key="status">
                    <Label color={item.status === 'Completed' ? 'green' : 'orange'}>{item.status}</Label>
                  </DataListCell>
                ]}
              />
            </DataListItemRow>
          </DataListItem>
        ))}
      </DataList>
    </main>
  );
}

function TradeTicket({
  draft,
  onDraftChange,
  onSubmit
}: {
  draft: TradeDraft;
  onDraftChange: (draft: TradeDraft) => void;
  onSubmit: () => void;
}) {
  const selectedHolding = holdings.find((holding) => holding.symbol === draft.symbol);
  const estimatedValue = (selectedHolding?.price ?? 0) * draft.quantity;

  return (
    <main className="screen" style={{ gap: t_global_spacer_400.var }}>
      <Title headingLevel="h1" size="2xl">
        Trade Ticket
      </Title>
      <section className="trade-grid">
        <Card>
          <CardTitle>Order form</CardTitle>
          <CardBody>
            <Form
              onSubmit={(event) => {
                event.preventDefault();
                onSubmit();
              }}
            >
              <FormGroup label="Side" fieldId="trade-side" isRequired>
                <FormSelect
                  id="trade-side"
                  value={draft.side}
                  onChange={(_event, value) => onDraftChange({ ...draft, side: value as TradeDraft['side'] })}
                >
                  <FormSelectOption value="Buy" label="Buy" />
                  <FormSelectOption value="Sell" label="Sell" />
                </FormSelect>
              </FormGroup>
              <FormGroup label="Symbol" fieldId="trade-symbol" isRequired>
                <FormSelect
                  id="trade-symbol"
                  value={draft.symbol}
                  onChange={(_event, value) => onDraftChange({ ...draft, symbol: value })}
                >
                  {holdings.map((holding) => (
                    <FormSelectOption key={holding.symbol} value={holding.symbol} label={holding.symbol} />
                  ))}
                </FormSelect>
              </FormGroup>
              <FormGroup label="Quantity" fieldId="trade-quantity" isRequired>
                <NumberInput
                  value={draft.quantity}
                  min={1}
                  inputName="trade-quantity"
                  inputAriaLabel="Trade quantity"
                  minusBtnAriaLabel="Decrease quantity"
                  plusBtnAriaLabel="Increase quantity"
                  onMinus={() => onDraftChange({ ...draft, quantity: Math.max(1, draft.quantity - 1) })}
                  onPlus={() => onDraftChange({ ...draft, quantity: draft.quantity + 1 })}
                  onChange={(event) => {
                    const value = Number((event.currentTarget as HTMLInputElement).value);
                    onDraftChange({ ...draft, quantity: Number.isFinite(value) && value > 0 ? value : 1 });
                  }}
                />
              </FormGroup>
              <FormGroup label="Order type" fieldId="order-type" isRequired>
                <FormSelect
                  id="order-type"
                  value={draft.orderType}
                  onChange={(_event, value) =>
                    onDraftChange({ ...draft, orderType: value as TradeDraft['orderType'] })
                  }
                >
                  <FormSelectOption value="Market" label="Market" />
                  <FormSelectOption value="Limit" label="Limit" />
                </FormSelect>
              </FormGroup>
              {draft.orderType === 'Limit' && (
                <FormGroup label="Limit price" fieldId="limit-price" isRequired>
                  <TextInput
                    id="limit-price"
                    type="number"
                    value={draft.limitPrice}
                    onChange={(_event, value) => onDraftChange({ ...draft, limitPrice: value })}
                    aria-label="Limit price"
                  />
                </FormGroup>
              )}
              <FormGroup label="Time in force" fieldId="time-in-force" isRequired>
                <FormSelect
                  id="time-in-force"
                  value={draft.timeInForce}
                  onChange={(_event, value) =>
                    onDraftChange({ ...draft, timeInForce: value as TradeDraft['timeInForce'] })
                  }
                >
                  <FormSelectOption value="Day" label="Day" />
                  <FormSelectOption value="Good till canceled" label="Good till canceled" />
                </FormSelect>
              </FormGroup>
              <ActionGroup>
                <Button variant="primary" type="submit">
                  Stage mock order
                </Button>
                <Button variant="link" type="button" onClick={() => onDraftChange(initialTrade)}>
                  Reset Order
                </Button>
              </ActionGroup>
            </Form>
          </CardBody>
        </Card>
        <Card>
          <CardTitle>Order summary</CardTitle>
          <CardBody>
            <DescriptionList isCompact>
              <DescriptionListGroup>
                <DescriptionListTerm>Instrument</DescriptionListTerm>
                <DescriptionListDescription>{selectedHolding?.name}</DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>Last mock price</DescriptionListTerm>
                <DescriptionListDescription>{formatCurrency(selectedHolding?.price ?? 0)}</DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>Estimated value</DescriptionListTerm>
                <DescriptionListDescription>{formatCurrency(estimatedValue)}</DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>Execution</DescriptionListTerm>
                <DescriptionListDescription>
                  Mock-only {draft.orderType.toLowerCase()} {draft.side.toLowerCase()} order
                </DescriptionListDescription>
              </DescriptionListGroup>
            </DescriptionList>
          </CardBody>
        </Card>
      </section>
    </main>
  );
}

function GovernanceReviewScreen() {
  const [report, setReport] = useState<GovernanceReport | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    fetch('/governance-report.json')
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Report request failed with ${response.status}`);
        }
        return response.json() as Promise<GovernanceReport>;
      })
      .then((nextReport) => {
        if (isMounted) {
          setReport(nextReport);
        }
      })
      .catch((error: Error) => {
        if (isMounted) {
          setLoadError(error.message);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  if (loadError) {
    return (
      <main className="screen" style={{ gap: t_global_spacer_400.var }}>
        <Title headingLevel="h1" size="2xl">
          Governance Review: {projectName}
        </Title>
        <Alert title="Governance report is unavailable" variant="warning">
          The generated reviewer artifact is missing.
        </Alert>
      </main>
    );
  }

  if (!report) {
    return (
      <main className="screen" style={{ gap: t_global_spacer_400.var }}>
        <Title headingLevel="h1" size="2xl">
          Governance Review: {projectName}
        </Title>
        <Card>
          <CardBody>Loading governance report</CardBody>
        </Card>
      </main>
    );
  }

  const design = report.governance.design;
  const content = report.governance.content;
  const latestRun = report.testHistory[0];
  const findings = [...design.violations, ...design.unknowns, ...content.violations, ...content.unknowns];

  return (
    <main className="screen" style={{ gap: t_global_spacer_400.var }}>
      <header className="screen-header">
        <div>
          <Title headingLevel="h1" size="2xl">
            Governance Review: {projectName}
          </Title>
          <span className="activity-meta">Project name: {projectName}</span>
          <span className="activity-meta">Generated {new Date(report.generatedAt).toLocaleString()}</span>
        </div>
        <StatusLabel status={report.governance.overall} />
      </header>

      <section className="overview-grid" aria-label="Governance status">
        <Card>
          <CardTitle>Visual/components</CardTitle>
          <CardBody>
            <StatusLabel status={design.overall} />
            <DescriptionList isCompact className="governance-summary">
              <DescriptionListGroup>
                <DescriptionListTerm>Violations</DescriptionListTerm>
                <DescriptionListDescription>{design.violations.length}</DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>Unknown</DescriptionListTerm>
                <DescriptionListDescription>{design.unknowns.length}</DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>Approved exceptions</DescriptionListTerm>
                <DescriptionListDescription>{design.approvedExceptions.length}</DescriptionListDescription>
              </DescriptionListGroup>
            </DescriptionList>
          </CardBody>
        </Card>
        <Card>
          <CardTitle>Content</CardTitle>
          <CardBody>
            <StatusLabel status={content.overall} />
            <DescriptionList isCompact className="governance-summary">
              <DescriptionListGroup>
                <DescriptionListTerm>Violations</DescriptionListTerm>
                <DescriptionListDescription>{content.violations.length}</DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>Unknown</DescriptionListTerm>
                <DescriptionListDescription>{content.unknowns.length}</DescriptionListDescription>
              </DescriptionListGroup>
              <DescriptionListGroup>
                <DescriptionListTerm>Rules</DescriptionListTerm>
                <DescriptionListDescription>{Object.keys(content.ruleResults).length}</DescriptionListDescription>
              </DescriptionListGroup>
            </DescriptionList>
          </CardBody>
        </Card>
        <Card>
          <CardTitle>Latest verification</CardTitle>
          <CardBody>
            <DescriptionList isCompact className="governance-summary">
              {latestRun.commands.map((command) => (
                <DescriptionListGroup key={command.label}>
                  <DescriptionListTerm>{command.label}</DescriptionListTerm>
                  <DescriptionListDescription>
                    <StatusLabel status={command.status} />
                  </DescriptionListDescription>
                </DescriptionListGroup>
              ))}
            </DescriptionList>
          </CardBody>
        </Card>
      </section>

      <Card>
        <CardTitle>Findings</CardTitle>
        <CardBody>
          {findings.length === 0 ? (
            <span>No blocking or unknown findings in the current report.</span>
          ) : (
            <FindingsTable findings={findings} />
          )}
        </CardBody>
      </Card>

      <Card>
        <CardTitle>Approved exceptions</CardTitle>
        <CardBody>
          {design.approvedExceptions.length === 0 ? (
            <span>No approved exceptions.</span>
          ) : (
            <Table aria-label="Approved exceptions table">
              <Thead>
                <Tr>
                  <Th>ID</Th>
                  <Th>Rule</Th>
                  <Th>Component</Th>
                  <Th>Area</Th>
                  <Th>Expires</Th>
                </Tr>
              </Thead>
              <Tbody>
                {design.approvedExceptions.map((exception) => (
                  <Tr key={exception.id}>
                    <Td dataLabel="ID">{exception.id}</Td>
                    <Td dataLabel="Rule">{exception.rule}</Td>
                    <Td dataLabel="Component">{exception.component}</Td>
                    <Td dataLabel="Area">{exception.affectedArea}</Td>
                    <Td dataLabel="Expires">{new Date(exception.expiresAt).toLocaleDateString()}</Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardTitle>Previous verification runs</CardTitle>
        <CardBody>
          <PreviousVerificationRunsTable testHistory={report.testHistory} />
        </CardBody>
      </Card>
    </main>
  );
}

function PreviousVerificationRunsTable({ testHistory }: { testHistory: GovernanceReport['testHistory'] }) {
  const [sortBy, setSortBy] = useState<ISortBy>({});
  const rows = useMemo(
    () =>
      testHistory.slice(0, 3).flatMap((run) =>
        run.commands.map((command) => ({
          ...command,
          commandName: formatCommandName(command),
          runId: run.id
        }))
      ),
    [testHistory]
  );
  const sortedRows = useMemo(() => {
    if (sortBy.index !== 0 && sortBy.index !== 1 && sortBy.index !== 2) {
      return rows;
    }

    const direction = sortBy.direction === SortByDirection.desc ? -1 : 1;
    if (sortBy.index === 0) {
      return [...rows].sort((a, b) => (Date.parse(a.runId) - Date.parse(b.runId)) * direction);
    }

    const sortKey = sortBy.index === 1 ? 'commandName' : 'status';
    return [...rows].sort((a, b) => a[sortKey].localeCompare(b[sortKey]) * direction);
  }, [rows, sortBy]);

  const onSort = (
    _event: React.MouseEvent,
    columnIndex: number,
    sortByDirection: SortByDirection
  ) => {
    setSortBy({ index: columnIndex, direction: sortByDirection });
  };

  return (
    <Table aria-label="Previous verification runs table">
      <Thead>
        <Tr>
          <Th sort={{ sortBy, onSort, columnIndex: 0, 'aria-label': 'Sort by run date' }}>Run</Th>
          <Th sort={{ sortBy, onSort, columnIndex: 1, 'aria-label': 'Sort by command' }}>Command</Th>
          <Th sort={{ sortBy, onSort, columnIndex: 2, 'aria-label': 'Sort by status' }}>Status</Th>
          <Th>Completed</Th>
        </Tr>
      </Thead>
      <Tbody>
        {sortedRows.map((command) => (
          <Tr key={`${command.runId}-${command.label}`}>
            <Td dataLabel="Run">{new Date(command.runId).toLocaleString()}</Td>
            <Td dataLabel="Command">{command.commandName}</Td>
            <Td dataLabel="Status">
              <StatusLabel status={command.status} />
            </Td>
            <Td dataLabel="Completed">{new Date(command.completedAt).toLocaleString()}</Td>
          </Tr>
        ))}
      </Tbody>
    </Table>
  );
}

function FindingsTable({ findings }: { findings: GovernanceViolation[] }) {
  return (
    <Table aria-label="Governance findings table">
      <Thead>
        <Tr>
          <Th>Rule</Th>
          <Th>Result</Th>
          <Th>Location</Th>
          <Th>Reason</Th>
          <Th>Suggested correction</Th>
        </Tr>
      </Thead>
      <Tbody>
        {findings.map((finding) => (
          <Tr key={`${finding.rule}-${finding.file}-${finding.line}`}>
            <Td dataLabel="Rule">{finding.rule}</Td>
            <Td dataLabel="Result">
              <StatusLabel status={finding.result} />
            </Td>
            <Td dataLabel="Location">
              {finding.file}:{finding.line}
            </Td>
            <Td dataLabel="Reason">{finding.reason}</Td>
            <Td dataLabel="Suggested correction">{finding.suggestedCorrection ?? 'Not available'}</Td>
          </Tr>
        ))}
      </Tbody>
    </Table>
  );
}

function StatusLabel({ status }: { status: string }) {
  const color =
    status === 'PASS' || status === 'PASS_WITH_APPROVED_EXCEPTIONS' || status === 'EXCEPTION'
      ? 'green'
      : status === 'UNKNOWN'
        ? 'orange'
        : 'red';

  return <Label color={color}>{formatStatus(status)}</Label>;
}

function formatStatus(status: string) {
  const words = status.replaceAll('_', ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function formatCommandName(command: GovernanceCommandRun) {
  if (command.label === 'Design-system governance') {
    return 'Governance check';
  }

  if (command.label === 'Lint') {
    return 'Run lint';
  }

  if (command.label === 'Tests') {
    return 'Test suite';
  }

  return formatStatus(command.label.replaceAll('-', ' '));
}
