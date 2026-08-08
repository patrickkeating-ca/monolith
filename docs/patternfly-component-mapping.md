# PatternFly baseline mapping

## Installed PatternFly evidence

- `@patternfly/react-core@6.6.0`: core application layout, navigation, cards, forms, alerts, labels, toolbar, pagination, tabs, and content components.
- `@patternfly/react-table@6.6.0`: composable table primitives (`Table`, `Thead`, `Tbody`, `Tr`, `Th`, `Td`).
- `@patternfly/react-charts@8.6.0`: PatternFly chart components. Victory-backed charts are imported from `@patternfly/react-charts/victory`; `victory` is installed as the optional peer dependency.
- `@patternfly/react-tokens@6.6.0`: PatternFly CSS variable tokens for local spacing/layout needs that are not covered by component props.
- Required global style import: `@patternfly/react-core/dist/styles/base.css`.

## Screen/component mapping

| Need | PatternFly mapping |
| --- | --- |
| Application shell | `Page`, `Masthead`, `PageSidebar`, `Nav` |
| Screen sections | `PageSection`, `Content`, `Grid`, `Flex` |
| Portfolio value | `Card`, `CardTitle`, `CardBody`, `DescriptionList`, `Label` |
| Portfolio chart | `Chart`, `ChartAxis`, `ChartGroup`, `ChartLine`, `ChartVoronoiContainer`, `ChartTooltip` from `@patternfly/react-charts/victory` |
| Allocation chart | `ChartDonut` from `@patternfly/react-charts/victory` |
| Holdings table | `Table`, `Thead`, `Tbody`, `Tr`, `Th`, `Td` from `@patternfly/react-table` |
| Holdings filters/actions | `Toolbar`, `ToolbarContent`, `ToolbarItem`, `SearchInput`, `Button` |
| Activity list | `DataList`, `DataListItem`, `DataListCell`, `Timestamp`, `Label` |
| Trade CTA | `Button` with PatternFly variants |
| Order form | `Form`, `FormGroup`, `TextInput`, `NumberInput`, `FormSelect`, `FormSelectOption`, `ActionGroup` |
| Notifications | `Alert`, `AlertGroup`, `AlertActionCloseButton` |

## Tokens/style mechanism

- Prefer component props, variants, and PatternFly layout components first.
- Use PatternFly global CSS variables and `@patternfly/react-tokens` for small app-specific layout gaps where PatternFly does not provide a direct component prop.
- Keep custom CSS limited to application layout composition and chart container sizing. Do not define a competing palette, typography system, shadows, border radii, or component skins.

## Known gaps/constraints

- PatternFly does not provide domain-specific brokerage widgets such as a portfolio value component or trade ticket component. These should be composed from PatternFly cards, forms, tables, labels, alerts, and buttons.
- Mock financial data means no live market pricing, order routing, account suitability, compliance disclosures, or investment advice behavior should be implied.
- Any richer trading workflow, chart annotation model, or order validation engine is outside PatternFly's component scope and should remain intentionally simple in this baseline.
