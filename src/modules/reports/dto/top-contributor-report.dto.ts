/**
 * Public user summary returned inside the top contributor report.
 */
export class TopContributorUserDto {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

/**
 * Response DTO representing the user with the highest approved contribution total.
 * When no approved contributions exist, `user` is `null` and `totalAmount` is `0`.
 */
export class TopContributorReportDto {
  user: TopContributorUserDto | null;
  totalAmount: number;
}
