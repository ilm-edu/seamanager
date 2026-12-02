import React from "react";
import { MeeladTeamsCategoriesView } from "./MeeladTeamsCategoriesView";

export const MeeladCategoriesView: React.FC<{
  onOpenHubSettings?: (section: "teams" | "meelad") => void;
}> = ({ onOpenHubSettings }) => {
  return (
    <MeeladTeamsCategoriesView
      initialSection="categories"
      onOpenHubSettings={onOpenHubSettings}
    />
  );
};
