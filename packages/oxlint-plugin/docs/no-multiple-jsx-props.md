# photon/no-multiple-jsx-props

An element may receive React elements through at most one prop. Compose the rest
as children.

Props configure behaviour and appearance. Children describe structure and
content. When a component takes its header, body and footer as props, it decides
the structure for everyone who uses it, and every new section needs a new prop.

## Bad

```tsx
<Card
    header={<Heading>Profile</Heading>}
    body={<UserProfile user={user} />}
    footer={<Button onClick={save}>Save</Button>}
/>
```

## Good

```tsx
<Card>
    <CardHeader>
        <Heading>Profile</Heading>
    </CardHeader>
    <CardBody>
        <UserProfile user={user} />
    </CardBody>
    <CardFooter>
        <Button onClick={save}>Save</Button>
    </CardFooter>
</Card>
```

One element prop is fine when the component controls where it goes:

```tsx
<Input placeholder="Search" leadingIcon={<SearchIcon />} />
```

## How to fix it

1. Make one small component per slot, named after the parent: `header` on `Card`
   becomes `CardHeader`. Export them separately, as `@tihlde/ui` does.
2. Move the markup and classes that wrapped each slot into its component.
3. Replace the slot props on the parent with `children`.
4. If a part needs state from the parent, share it through context.

Moving the elements into a variable or a config object is not a fix. It hides
the same API from the rule.

## What counts

| Counts                                                   | Does not count                                |
| -------------------------------------------------------- | --------------------------------------------- |
| Elements and fragments                                   | Nested children                               |
| Elements inside `? :`, `&&`, `\|\|`, `??` and type casts | Functions, e.g. `renderItem={() => <Item />}` |
| Elements inside arrays and objects                       | The props `render`, `loading` and `error`     |
| An explicit `children` prop                              |                                               |

The rule reads only what is written in the prop. It does not follow variables,
function calls or spread props.

To ignore another prop everywhere, add it to `IGNORED_PROPS` in
[`no-multiple-jsx-props.ts`](../src/no-multiple-jsx-props.ts).

## Exceptions

Third-party components sometimes leave no choice. Disable the rule on the line
above the opening tag, and say why:

```tsx
// oxlint-disable-next-line photon/no-multiple-jsx-props -- the library's own API
<ThirdPartyLayout left={<Menu />} right={<Content />} />
```

Among JSX children, use `{/* oxlint-disable-next-line … */}`.
