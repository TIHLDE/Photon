import { Card, CardContent, CardHeader, CardTitle } from "@tihlde/ui/ui/card";
import { Separator } from "@tihlde/ui/ui/separator";
import type { ReactNode } from "react";

type DetailsCardProps = {
    title: string;
    children: ReactNode;
};

export function DetailsCard({ title, children }: DetailsCardProps) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>{title}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
                {children}
            </CardContent>
        </Card>
    );
}

export function DetailsCardItem({ children }: { children: ReactNode }) {
    return (
        <>
            <Separator className="first:hidden" />
            {children}
        </>
    );
}
