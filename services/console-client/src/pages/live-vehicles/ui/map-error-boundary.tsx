import { Component, type ReactNode } from "react";

import { Button } from "@/shared/ui";

import { MapNotice } from "./map-notice";

type MapErrorBoundaryProps = { readonly children: ReactNode };

const handleReload = () => {
    window.location.reload();
};

/** Keeps the rest of the page when the map throws while it renders. React itself logs what was thrown. */
export class MapErrorBoundary extends Component<MapErrorBoundaryProps, { readonly hasStopped: boolean }> {
    static getDerivedStateFromError() {
        return { hasStopped: true };
    }

    override readonly state = { hasStopped: false };

    override render() {
        if (!this.state.hasStopped) {
            return this.props.children;
        }

        return (
            <MapNotice
                role="alert"
                hasTimeBelow={true}
                actions={<Button onClick={handleReload}>Reload the page</Button>}
            >
                <p>The map stopped on an unexpected error.</p>
            </MapNotice>
        );
    }
}
