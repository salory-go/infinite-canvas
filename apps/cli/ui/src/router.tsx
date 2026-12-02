import { PluginPageView } from "@infinite-canvas/workbench/components/plugins/plugin-contributions";
import { createBrowserRouter, Navigate, Outlet } from "react-router-dom";

import UserLayout from "@infinite-canvas/workbench/layouts/user-layout";
import AssetsPage from "@infinite-canvas/workbench/pages/assets";
import CanvasPage from "@infinite-canvas/workbench/pages/canvas";
import CanvasProjectPage from "@infinite-canvas/workbench/pages/canvas/project";
import NotFound from "@infinite-canvas/workbench/pages/not-found";
import CardsPage from "@infinite-canvas/workbench/pages/cards";
import TopicsPage from "@infinite-canvas/workbench/pages/topics";
import VmWorksPage from "@infinite-canvas/workbench/pages/vm";
import VmNewPage from "@infinite-canvas/workbench/pages/vm/new";

export const router = createBrowserRouter([
    {
        element: (
            <UserLayout>
                <Outlet />
            </UserLayout>
        ),
        children: [
            { path: "/extensions/:pageId", element: <PluginPageView /> },
            { path: "/", element: <Navigate to="/topics" replace /> },
            { path: "/assets", element: <AssetsPage /> },
            { path: "/canvas", element: <CanvasPage /> },
            { path: "/topics", element: <TopicsPage /> },
            { path: "/vm", element: <VmWorksPage /> },
            { path: "/vm/new", element: <VmNewPage /> },
            { path: "/cards", element: <CardsPage /> },
            { path: "/canvas/:id", element: <CanvasProjectPage /> },
            { path: "*", element: <NotFound /> },
        ],
    },
]);
