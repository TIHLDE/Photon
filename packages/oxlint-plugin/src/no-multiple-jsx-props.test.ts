import { RuleTester } from "oxlint/plugins-dev";
import { describe, it } from "vitest";

import { noMultipleJsxProps } from "./no-multiple-jsx-props.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const ruleTester = new RuleTester({
    languageOptions: { parserOptions: { lang: "tsx" } },
});

const error = (element: string, props: string[], part: string) => ({
    message: `<${element}> gets React elements through ${props.length} props (${props.join(", ")}). Pass at most one, and compose the rest as children, e.g. <${element}><${part}>…</${part}></${element}>. See packages/oxlint-plugin/docs/no-multiple-jsx-props.md`,
});

ruleTester.run("no-multiple-jsx-props", noMultipleJsxProps, {
    valid: [
        {
            name: "a single element prop",
            code: `<Input placeholder="Search" leadingIcon={<SearchIcon />} />`,
        },
        {
            name: "a single element prop next to children",
            code: `<Field label={<Label />}><Input /><Hint /></Field>`,
        },
        {
            name: "composition through children",
            code: `<Card><Card.Header title="Profile" /><Card.Body><Profile /></Card.Body></Card>`,
        },
        {
            name: "render does not count",
            code: `<Button render={<Link to="/" />} icon={<Icon />} />`,
        },
        {
            name: "loading and error do not count",
            code: `<Document loading={<Spinner />} error={<ErrorMessage />} header={<Header />} />`,
        },
        {
            name: "render callbacks are not elements",
            code: `<List header={<Header />} renderItem={(item) => <Item item={item} />} empty={() => <Empty />} />`,
        },
        {
            name: "elements only used in a condition",
            code: `<Card header={<Header />} open={isOpen(<Body />) ? "yes" : "no"} />`,
        },
        {
            name: "one element prop on each of two nested elements",
            code: `<Page header={<Header left={<Logo />} />} />`,
        },
    ],
    invalid: [
        {
            name: "elements in several props",
            code: `<Card header={<Header />} title="Profile" footer={<Footer />} />`,
            errors: [
                {
                    ...error("Card", ["header", "footer"], "CardHeader"),
                    line: 1,
                    column: 1,
                },
            ],
        },
        {
            name: "render is left out of the count and the message",
            code: `<Button render={<Link />} start={<Icon />} end={<Icon />} />`,
            errors: [error("Button", ["start", "end"], "ButtonStart")],
        },
        {
            name: "fragments",
            code: `<Modal title={<>Sure?</>} actions={<><Cancel /><Remove /></>} />`,
            errors: [error("Modal", ["title", "actions"], "ModalTitle")],
        },
        {
            name: "conditional and logical expressions",
            code: `<Card header={isOpen ? <Header /> : null} body={isOpen && <Body />} footer={footer ?? <Footer />} />`,
            errors: [error("Card", ["header", "body", "footer"], "CardHeader")],
        },
        {
            name: "arrays and objects",
            code: `<Menu items={[<Item key="a" />]} slots={{ footer: <Footer /> }} />`,
            errors: [error("Menu", ["items", "slots"], "MenuItems")],
        },
        {
            name: "parentheses and type assertions",
            code: `<Card header={(<Header />)} footer={<Footer /> as ReactNode} />`,
            errors: [error("Card", ["header", "footer"], "CardHeader")],
        },
        {
            name: "an explicit children prop",
            code: `<Card header={<Header />} children={<Body />} />`,
            errors: [error("Card", ["header", "children"], "CardHeader")],
        },
        {
            name: "the example skips children and drops the Slot suffix",
            code: `<Filters children={<Body />} searchSlot={<Search />} />`,
            errors: [
                error("Filters", ["children", "searchSlot"], "FiltersSearch"),
            ],
        },
        {
            name: "member expression names",
            code: `<Card.Header left={<Logo />} right={<Menu />} />`,
            errors: [
                error("Card.Header", ["left", "right"], "Card.HeaderLeft"),
            ],
        },
        {
            name: "each offending element in a nested tree",
            code: `<Page header={<Header left={<Logo />} right={<Menu />} />} content={<Dashboard />} />`,
            errors: [
                error("Page", ["header", "content"], "PageHeader"),
                error("Header", ["left", "right"], "HeaderLeft"),
            ],
        },
    ],
});
